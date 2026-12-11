"""ReqShift web UI.

    py -3 app.py            then open http://localhost:8020

A small local server, because the browser alone cannot do this job: calling Claude
needs a credential, and a credential cannot live in a page you double-click. That is
the one reason ReqShift is not a single self-contained file the way GoalShift is.

Extraction takes a minute or two, so work runs on a background thread and the page
polls for stage updates rather than hanging on one long request.
"""
import argparse
import json
import os
import re
import time
import socket
import sys
import threading
import traceback
import uuid
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

HERE = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIST = os.path.join(HERE, "frontend", "dist")
FRONTEND_PUBLIC = os.path.join(HERE, "frontend", "public")
# Only these public documents and photographs are served beside the Vite bundles.
PUBLIC_FILES = {
    "/font-licenses.txt": "text/plain; charset=utf-8",
    "/sample-report.pdf": "application/pdf",
    "/sample-report-cover.webp": "image/webp",
    # The interactive sample (#sample) reads its job and its downloads from here.
    "/sample-job.json": "application/json; charset=utf-8",
    "/sample-report.docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "/sample-clarification-letter.docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "/sample-clarification-letter.pdf": "application/pdf",
    "/og.png": "image/png",
    "/industrial/credits.html": "text/html; charset=utf-8",
    "/industrial/model-studio.svg": "image/svg+xml",
    **{f"/industrial/{subject}{size}.webp": "image/webp"
       for subject in ("hero", "problem", "welding", "bottling", "integration")
       for size in ("", "-small")},
}
sys.path.insert(0, HERE)

import analyze
import clarify
import analyze_smt
import export
import extractor
import gaps
import intake
import llm
import locate
import prescreen
import readings as readings_mod
import solve_isolated
import verify
import report
import schema

JOBS = {}
JOBS_LOCK = threading.Lock()

# Limits for the numbers a reader types in at step 2. Measured, see /api/reanalyze.
MAX_INSTANCES = 20          # of any ONE actor. 20 costs 14 seconds, 22 costs 70.
MAX_CONFIGURATIONS = 20000  # across the whole model.

STAGES = [
    ("read", "Reading the requirements"),
    ("screen", "Checking the document is in scope"),
    ("extract", "AI drafts a goal model"),
    ("check", "Checking the model is well formed"),
    ("audit", "Auditing what each number counts"),
    ("solve", "GoalShift proves what follows"),
    ("write", "Writing the findings up"),
]


# Where analyses and uploads live. A hosted server points this at a persistent volume.
DATA_DIR = os.environ.get("REQSHIFT_DATA_DIR") or HERE
JOBS_DIR = os.path.join(DATA_DIR, "out_jobs")
UPLOADS_DIR = os.path.join(DATA_DIR, "out_uploads")   # uploaded PDFs, for the annotated copy
_UPLOAD_ID = re.compile(r"^[0-9a-f]{32}$")


# ---- access and retention -------------------------------------------------------
# Hosted, the server is shared by several pilot customers. Each gets an access code;
# an analysis belongs to the code that started it and is invisible to every other.
# Locally, with no codes configured, everything works as before.

def access_codes():
    raw = os.environ.get("REQSHIFT_ACCESS_CODES", "")
    return {c.strip() for c in raw.split(",") if c.strip()}


def owner_of(code):
    """A stable, non-reversible tag for an access code, stored with each job."""
    import hashlib
    return hashlib.sha256(("reqshift:" + code).encode()).hexdigest()[:20] if code else None


RETENTION_DAYS = float(os.environ.get("REQSHIFT_RETENTION_DAYS", "30"))


def delete_job(job_id):
    """Remove an analysis everywhere it is kept: memory, its file, its uploaded PDF."""
    job = load_job(job_id)
    with JOBS_LOCK:
        JOBS.pop(job_id, None)
    removed = []
    if _JOB_ID.match(job_id or ""):
        p = os.path.join(JOBS_DIR, job_id + ".json")
        if os.path.exists(p):
            os.remove(p)
            removed.append("analysis")
    up = upload_path((job or {}).get("upload_id"))
    if up:
        os.remove(up)
        removed.append("uploaded PDF")
    _BASELINES.pop((job_id, "sat"), None)
    _BASELINES.pop((job_id, "smt"), None)
    return removed


def purge_expired(days=None):
    """Delete analyses and uploads older than the retention period."""
    days = RETENTION_DAYS if days is None else days
    cutoff = time.time() - days * 86400
    gone = 0
    for d in (JOBS_DIR, UPLOADS_DIR):
        if not os.path.isdir(d):
            continue
        for fn in os.listdir(d):
            p = os.path.join(d, fn)
            try:
                if os.path.getmtime(p) < cutoff:
                    if d == JOBS_DIR and fn.endswith(".json"):
                        delete_job(fn[:-5])
                    elif os.path.exists(p):
                        os.remove(p)
                    gone += 1
            except OSError:
                pass
    return gone


def _purge_loop():
    while True:
        try:
            purge_expired()
        except Exception:
            pass
        time.sleep(3600)


def upload_path(upload_id):
    if not _UPLOAD_ID.match(upload_id or ""):
        return None
    p = os.path.join(UPLOADS_DIR, upload_id + ".pdf")
    return p if os.path.exists(p) else None
_JOB_ID = re.compile(r"^[0-9a-f]{12}$")


def set_stage(job_id, stage, **extra):
    if stage == "done":
        # What the AI calls cost, from the API's own usage numbers. Kept with the
        # job for the operator; never sent to the customer (see /api/job).
        used = llm.spend(job_id)
        if used["calls"]:
            extra.setdefault("ai_usage", used)
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        if job:
            job["stage"] = stage
            job.update(extra)
            finished = dict(job) if stage == "done" else None
        else:
            finished = None
    if finished:
        _persist(finished)


def _persist(job):
    """Keep a finished job on disk, so a page refresh or a server restart does not
    lose a result that took twenty minutes and real money to produce."""
    try:
        os.makedirs(JOBS_DIR, exist_ok=True)
        tmp = os.path.join(JOBS_DIR, job["id"] + ".json.tmp")
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(job, f)
        os.replace(tmp, os.path.join(JOBS_DIR, job["id"] + ".json"))
    except Exception:
        pass                      # persistence is a convenience, never a gate


def load_job(job_id):
    """A job from memory, or from disk if the server has restarted since."""
    with JOBS_LOCK:
        job = JOBS.get(job_id)
        if job:
            return dict(job)
    if not _JOB_ID.match(job_id or ""):
        return None
    path = os.path.join(JOBS_DIR, job_id + ".json")
    if not os.path.exists(path):
        return None
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def _place_quotes(gap_list, lead, page_texts):
    """Give every quoted sentence the page it sits on, when the input was a PDF."""
    index = locate.page_index(page_texts)
    by_actor = {}
    for g in gap_list:
        g["page"] = locate.find_page(g.get("source_the_number_came_from"), index)
        for r in g.get("rests_on") or []:
            r["page"] = locate.find_page(r.get("quote"), index)
        by_actor.setdefault(g["actor"], g)
    for item in lead:
        g = by_actor.get(item.get("actor")) or {}
        item["source"] = g.get("source_the_number_came_from") or ""
        item["page"] = g.get("page")


def _keep_model(job_id, spec, trace):
    """Write a finished extraction to disk so a later failure cannot waste it.

    Twenty minutes of reading and auditing an 83 page specification was thrown
    away by a solver crash, and the model it had already produced was correct and
    sitting in memory the whole time. Anything that reaches this point can be
    re-analysed with `reqshift.py --spec`, which calls no language model at all.
    """
    try:
        d = os.path.join(HERE, "out_recovered", str(job_id)[:8])
        os.makedirs(d, exist_ok=True)
        for name, obj in (("model.spec.json", spec), ("model.trace.json", trace)):
            with open(os.path.join(d, name), "w", encoding="utf-8") as f:
                f.write(json.dumps(obj, indent=1))
        return os.path.relpath(d, HERE).replace(os.sep, "/")
    except Exception:
        return None


def _side_reading(text, backend, gaps_only):
    """One more independent reading of the document, for the gap report only.

    It runs the passes that decide WHICH counts are gaps: naming, extraction, the
    main audit and the maximum audit. The other audits shape the model the solver
    proves things about, and the side readings never reach the solver."""
    parts = []
    if gaps_only:
        try:
            parts = extractor.enumerate_parts(text, backend=backend)
        except Exception:
            parts = []
    extracted = extractor.extract(text, backend=backend, parts=parts)
    if schema.shape_errors(extracted):
        return None
    spec, trace = schema.to_spec(extracted)
    audit = None
    try:
        audit = verify.verify(spec, trace, text, backend=backend)
        if any(r.get("verdict") != "ok" for r in audit["results"]):
            spec, _ = verify.apply_verdicts(spec, audit["results"])
    except Exception:
        pass
    try:
        xaudit = verify.verify_maximums(spec, trace, text, backend=backend)
        if xaudit["results"]:
            spec, *_ = verify.apply_maximum_verdicts(spec, xaudit["results"])
    except Exception:
        pass
    return gaps.build(spec, (audit or {}).get("results"), trace)


SIDE_READING_WAIT = 1800     # seconds the report waits for the extra readings


def run_job(job_id, text, explain, backend, goalshift_dir, engine="sat",
            screening=True, verifying=True, gaps_only=False, page_texts=None,
            doc_name=None, readings=1):
    side = {"lists": [], "errors": []}
    side_thread = None
    llm.bind(job_id)                 # charge this thread's API calls to this job
    try:
        set_stage(job_id, "read")

        # Layer 0. Ten real documents were all out of scope, and each cost 230 to
        # 624 seconds of extraction to discover that. Worse, an out-of-scope model
        # can reach the solver with billions of configurations and hang this job
        # forever. Ask first, in about ten seconds.
        screen = None
        if screening:
            set_stage(job_id, "screen")
            try:
                screen = prescreen.prescreen(text, backend=backend)
            except Exception as e:
                set_stage(job_id, "screen", screen_error=str(e))
            # The screen refuses a document because it states no counts. That is
            # right for the SOLVER, which then has nothing to combine, and wrong for
            # the GAP REPORT, whose whole job is to list the counts that are missing.
            # Measured on four refused real documents in August, all four produced
            # substantial gap reports. So in gap-report mode the verdict becomes a
            # note on the report instead of a stop.
            if screen and not screen["in_scope"] and not gaps_only:
                set_stage(job_id, "done", state="out_of_scope", screen=screen,
                          reason=screen.get("reason", ""))
                return

        set_stage(job_id, "extract", screen=screen)
        # Further readings run beside the main one, one at a time: each starts a
        # `claude` process, and two at once on a small machine is how a run dies.
        if readings > 1:
            def _work():
                llm.bind(job_id)
                for _ in range(readings - 1):
                    try:
                        got = _side_reading(text, backend, gaps_only)
                        if got is not None:
                            side["lists"].append(got)
                    except Exception as e:
                        side["errors"].append(str(e)[:300])
            side_thread = threading.Thread(target=_work, daemon=True)
            side_thread.start()
        # The naming pass finds about three times the participants, measured on two
        # documents from different genres. It is confined to the gap report because
        # those participants take the solver to 237 trillion configurations against a
        # 200,000 cap, where nothing is analysed at all.
        parts = []
        if gaps_only:
            try:
                parts = extractor.enumerate_parts(text, backend=backend)
                set_stage(job_id, "extract", screen=screen, named_parts=len(parts))
            except Exception as e:
                # Never a gate. Losing this costs recall, blocking on it costs the run.
                set_stage(job_id, "extract", screen=screen, naming_error=str(e))
        extracted = extractor.extract(text, backend=backend, parts=parts)

        set_stage(job_id, "check")
        shape = schema.shape_errors(extracted)
        if shape:
            set_stage(job_id, "done", state="error", errors=shape,
                      error_kind="malformed", raw=extracted)
            return
        spec, trace = schema.to_spec(extracted)

        # Layer 2b. 95% of extracted bounds were unsupported by the text. A wrong
        # number is worse than none, because the solver treats it as fact.
        # Every audit below catches BROADLY on purpose. They were catching only
        # `extractor.ExtractionError`, and on 25 August a `claude` CLI call hung and
        # raised `subprocess.TimeoutExpired` after 1800 seconds, which slipped past
        # that handler and destroyed a run that had already cost twenty minutes.
        # An audit is an improvement to the model, never a gate on it: one that
        # cannot finish should cost its own contribution and nothing else.
        #
        # Each one also checkpoints the spec it produced. The spec used to be stored
        # once, before any audit ran, so a later failure recovered the raw extraction
        # and threw away the expensive half. That recovery came back with 8,192
        # configurations where the audited model gives a few hundred.
        audit = None
        maudit = None
        min_changed, min_unstated = [], []
        xaudit = None
        max_changed, max_unstated, max_refused = [], [], []
        qaudit = None
        saudit = None
        structure_changed, structure_fixed, structure_flagged = [], [], []
        daudit = None
        decomp_fixed, decomp_flagged = [], []
        recall = None
        draudit = None
        dep_added, dep_rejected, dep_added_rejected = [], [], []
        if verifying:
            set_stage(job_id, "audit", spec=spec, trace=trace)
            try:
                audit = verify.verify(spec, trace, text, backend=backend)
                if any(r.get("verdict") != "ok" for r in audit["results"]):
                    spec, _changed = verify.apply_verdicts(spec, audit["results"])
                    set_stage(job_id, "audit", spec=spec)
            except Exception as e:
                set_stage(job_id, "audit", audit_error=str(e))

            # The minimum, which decides whether there is a finding at all and was
            # the one field nothing checked. Two readings of the same document
            # disagreed on it while agreeing 90% on the participants themselves.
            try:
                maudit = verify.verify_minimums(spec, trace, text, backend=backend)
                if maudit["results"]:
                    spec, min_changed, min_unstated =                         verify.apply_minimum_verdicts(spec, maudit["results"])
                    set_stage(job_id, "audit", spec=spec)
            except Exception as e:
                set_stage(job_id, "audit", minimum_audit_error=str(e))

            # The maximum, the twin of the pass above. `hi_stated` decides which
            # participants become a cardinality gap and nothing audited it, so the
            # gap count moved between readings of one unchanged document.
            try:
                xaudit = verify.verify_maximums(spec, trace, text, backend=backend)
                if xaudit["results"]:
                    spec, max_changed, max_unstated, max_refused =                         verify.apply_maximum_verdicts(spec, xaudit["results"])
                    set_stage(job_id, "audit", spec=spec)
            except Exception as e:
                set_stage(job_id, "audit", maximum_audit_error=str(e))

            # The other numbers, audited for the same reason. An unchecked capacity
            # produces a finding that reads "capped at 6", which sounds measured.
            try:
                qaudit = verify.verify_quantities(spec, trace, text, backend=backend)
                if qaudit["results"]:
                    spec, dropped = verify.apply_quantity_verdicts(spec, qaudit["results"])
                    set_stage(job_id, "audit", spec=spec)
            except Exception as e:
                set_stage(job_id, "audit", quantity_audit_error=str(e))

            # And the shape. Every finding is made of dependencies, so an invented
            # one invents a defect and a missing one hides the defect the customer
            # is paying for. This was the last unguarded layer.
            try:
                saudit = verify.verify_structure(spec, trace, text, backend=backend)
                if saudit["results"]:
                    spec, structure_fixed, structure_flagged = \
                        verify.apply_structure_verdicts(spec, saudit["results"])
                    structure_changed = structure_fixed + structure_flagged
                    set_stage(job_id, "audit", spec=spec)
            except Exception as e:
                set_stage(job_id, "audit", structure_audit_error=str(e))

            # The breakdown inside each actor, and which goal is its root. A wrong
            # operator is corrected; anything unsupported is flagged rather than
            # removed, because removing a breakdown makes a goal a leaf and a leaf
            # is trivially satisfied, which HIDES defects.
            try:
                daudit = verify.verify_decomposition(spec, trace, text, backend=backend)
                if daudit["results"]:
                    spec, decomp_fixed, decomp_flagged = \
                        verify.apply_decomposition_verdicts(spec, daudit["results"])
                    set_stage(job_id, "audit", spec=spec)
            except Exception as e:
                set_stage(job_id, "audit", decomp_audit_error=str(e))

            # And the dependency the extraction never drew. A fresh pair of readings
            # of the same specification agreed on every bound and still disagreed on
            # every finding, because one of them missed a single edge and an actor
            # with no edge into it cannot block anything. This proposes and then
            # confirms, and adds only what arrives with a quote.
            try:
                draudit = verify.verify_dep_recall(spec, trace, text, backend=backend)
                if draudit["results"]:
                    spec, trace, dep_added, dep_rejected =                         verify.apply_dep_recall_verdicts(spec, trace, draudit)
                    # The confirming pass above never got the four traps S_SYSTEM
                    # names, and it accepted an exception-case fallback as a hard
                    # dependency on ElectraNet. Every added edge gets the stricter
                    # reading, scoped to those edges so a settled verdict elsewhere
                    # cannot be flipped and a mark quietly lost.
                    if dep_added:
                        gate = verify.verify_structure(
                            spec, trace, text, backend=backend,
                            only=[k for k, _m, _q, _w in dep_added])
                        spec, _gfixed, dep_added_rejected = \
                            verify.apply_structure_verdicts(spec, gate["results"])
                        set_stage(job_id, "audit", spec=spec, trace=trace)
            except Exception as e:
                set_stage(job_id, "audit", dep_recall_error=str(e))

            # And what the extraction missed, which every audit above is blind to.
            # Reported, never applied: a participant this pass proposes would need
            # goals, a root and bounds that no second opinion should invent.
            try:
                recall = verify.verify_recall(spec, trace, text, backend=backend)
            except Exception as e:
                set_stage(job_id, "audit", recall_error=str(e))

        # The engine follows the model, not a dropdown. A stated minimum above one
        # cannot be expressed in SAT at all, and capacity or timing would be
        # silently ignored by it, which is worse than being refused.
        engine_reason = None
        if engine == "sat":
            want, why = analyze_smt.engine_for(spec)
            if want == "smt" and analyze_smt.available():
                engine, engine_reason = "smt", why
            elif want == "smt":
                engine_reason = ("z3 is not installed, so " + why
                                 + ". Those numbers were left out of the analysis.")
                for a in spec["actors"]:
                    if int(a.get("lo", 0)) > 1:
                        a["lo"] = 1          # or GoalShift refuses the model outright

        gap_list = gaps.build(spec, (audit or {}).get("results"), trace)
        # Severity says what a missing number is CONNECTED to. This says whether it
        # can change the answer at all, which is the question a reader has, and it
        # is answered by the solver rather than by a rule of thumb.
        # Ranking asks the solver what each gap can change, ONE CALL PER GAP. On a
        # naming-pass model that is fifty-odd solves of a model the solver has already
        # refused, so the mode that needs ranking least is the one that cannot afford it.
        if not gaps_only:
            try:
                # Every solve goes through the same door. One rule with no exceptions
                # is the only version of this that stays true: the first fix covered the
                # job path, missed these two, and the crash came straight back through
                # the one the reader actually clicks.
                analyzer = (lambda sp: solve_isolated.solve(
                    sp, smt=(engine == "smt"), goalshift_dir=goalshift_dir))
                gap_list = gaps.rank_by_effect(spec, gap_list, analyzer)
            except Exception:
                pass                  # ranking is an improvement, never a gate
        # After the ranking, and outside the try, because a ranking that failed is
        # still a gap list that must carry its marks.
        gaps.attach_provenance(gap_list, spec, trace)
        if side_thread is not None:
            set_stage(job_id, "gaps" if gaps_only else "solve", waiting_for_readings=True)
            side_thread.join(SIDE_READING_WAIT)
            gap_list = readings_mod.merge(gap_list, list(side["lists"]))
            set_stage(job_id, "gaps" if gaps_only else "solve",
                      readings_done=1 + len(side["lists"]), readings_asked=readings,
                      reading_errors=side["errors"] or None, waiting_for_readings=False)
        gaps_md = (gaps.to_markdown(gap_list, doc_name or "this specification", screen)
                   if gap_list else None)
        # Computed here, never in the page. The choice prefers gaps carrying no audit
        # doubt, and a second copy of that rule in JavaScript would be the third time
        # logic in this project drifted away from its duplicate. Only gaps more than
        # one reading agrees on can lead the report.
        sure = [g for g in gap_list if g.get("confidence", "confirmed") != "possible"]
        gaps_lead = gaps.lead_items(sure) if sure else []
        _place_quotes(gap_list, gaps_lead, page_texts)

        if gaps_only:
            # The gap report is the whole deliverable here, so this is a DONE state and
            # not a failure. It answers "what does this specification fail to state"
            # without a solver, which is also why it cannot crash or hang the way the
            # proof path did.
            set_stage(job_id, "done", state="gaps_only", spec=spec, trace=trace,
                      audit=audit, gaps=gap_list, gaps_markdown=gaps_md,
                      gaps_lead=gaps_lead,
                      quantity_audit=qaudit, structure_audit=saudit,
                      structure_changed=structure_changed,
                      structure_flagged=structure_flagged, minimum_audit=maudit,
                      maximum_audit=xaudit, max_changed=max_changed,
                      max_unstated=max_unstated, max_refused=max_refused,
                      minimum_changed=min_changed, minimum_unstated=min_unstated,
                      decomp_audit=daudit, decomp_fixed=decomp_fixed,
                      decomp_flagged=decomp_flagged, recall=recall,
                      dep_recall=draudit, dep_added=dep_added,
                      dep_rejected=dep_rejected, dep_added_rejected=dep_added_rejected,
                      named_parts=len(parts), screen=screen)
            return
        set_stage(job_id, "solve", spec=spec, trace=trace, audit=audit,
                  gaps=gap_list, gaps_markdown=gaps_md, quantity_audit=qaudit,
                  gaps_lead=gaps_lead,
                  structure_audit=saudit, structure_changed=structure_changed,
                  structure_flagged=structure_flagged, minimum_audit=maudit, maximum_audit=xaudit,
                  max_changed=max_changed, max_unstated=max_unstated,
                  max_refused=max_refused,
                  minimum_changed=min_changed, minimum_unstated=min_unstated,
                  decomp_audit=daudit, decomp_fixed=decomp_fixed,
                  decomp_flagged=decomp_flagged, recall=recall,
                  dep_recall=draudit, dep_added=dep_added, dep_rejected=dep_rejected,
                  dep_added_rejected=dep_added_rejected,
                  engine=engine, engine_reason=engine_reason)
        # The solver runs in its own process. z3's native reference counting is
        # driven from whichever thread the garbage collector happens to be on, and
        # this server hands each job to a worker while answering polls on others.
        # On 25 August that combination killed a run after twenty minutes of
        # extraction and audits, inside `z3.And(n[t] >= lo, n[t] <= hi)`, with an
        # access violation and an `invalid dec_ref command` beside it in the log.
        # It never reproduced in isolation, so it is a race rather than a bug with
        # an address, and a separate interpreter makes the whole class impossible.
        # It also stops a native crash taking the server down with the job.
        result = solve_isolated.solve(spec, smt=(engine == "smt"),
                                      goalshift_dir=goalshift_dir)
        if not result.get("ok"):
            # The extraction and nine audits cost minutes and real money, so they
            # are written to disk before the error is reported. A solver failure
            # must never mean reading the document again.
            kept = _keep_model(job_id, spec, trace)
            set_stage(job_id, "done", state="error", errors=result["errors"],
                      error_kind="invalid", spec=spec, trace=trace, engine=engine,
                      kept_model=kept)
            return
        found = analyze.findings(spec, result)
        if engine == "smt":
            # Ceilings and deadline shortfalls are solved for, so they only exist here.
            found += analyze_smt.extra_findings(spec, result, goalshift_dir)
        # After the extras, so one pass covers both engines. Carries every audit flag
        # from the dependency it sits on to the findings that rest on it.
        analyze.provenance(spec, trace, found)
        summary = analyze.summary(spec, result, found)
        brief = report.digest(spec, result, found, trace)

        writeup = None
        if explain:
            set_stage(job_id, "write")
            try:
                writeup = extractor.explain(brief, backend=backend)
            except Exception as e:
                writeup = None
                set_stage(job_id, "write", writeup_error=str(e))

        md = report.markdown(spec, result, found, trace, "pasted requirements", writeup)
        set_stage(job_id, "done", state="done", spec=spec, trace=trace, result=result,
                  findings=found, summary=summary, writeup=writeup, markdown=md,
                  engine=engine, engine_reason=engine_reason, screen=screen,
                  audit=audit, quantity_audit=qaudit, structure_audit=saudit,
                  structure_changed=structure_changed,
                  structure_flagged=structure_flagged, minimum_audit=maudit, maximum_audit=xaudit,
                  max_changed=max_changed, max_unstated=max_unstated,
                  max_refused=max_refused,
                  minimum_changed=min_changed, minimum_unstated=min_unstated,
                  decomp_audit=daudit,
                  decomp_fixed=decomp_fixed, decomp_flagged=decomp_flagged,
                  dep_recall=draudit, dep_added=dep_added, dep_rejected=dep_rejected,
                  dep_added_rejected=dep_added_rejected,
                  recall=recall, gaps=gap_list, gaps_markdown=gaps_md)
    except extractor.ExtractionError as e:
        kind = "budget" if isinstance(e, llm.BudgetExceeded) else "backend"
        set_stage(job_id, "done", state="error", errors=[str(e)], error_kind=kind)
    except Exception:
        # Same reasoning. Whatever broke, the model already built is worth more
        # than the traceback, so it is kept before the error is reported.
        kept = None
        try:
            with JOBS_LOCK:
                j = JOBS.get(job_id) or {}
                sp, tr = j.get("spec"), j.get("trace")
            if sp:
                kept = _keep_model(job_id, sp, tr)
        except Exception:
            pass
        set_stage(job_id, "done", state="error", error_kind="crash",
                  kept_model=kept, errors=[traceback.format_exc(limit=3)])


# ---- proving ------------------------------------------------------------------

def prove(spec, engine, trace, goalshift_dir, source="pasted requirements"):
    """Solve an edited model and return findings, as /api/reanalyze answers.

    Experiment A died on models with 10^13 configurations, every one of them caused
    by a bound nobody had checked. A person typing numbers can do the same by hand,
    so refuse before the solver hangs and say which number is responsible.

    Two separate limits, both measured on this machine rather than guessed. The
    binding one is INSTANCES OF A SINGLE ACTOR, because GoalShift gives every
    instance its own variables and the clause count roughly quadruples for every two
    more: 16 instances is 0.26M clauses and a second, 18 is 1.0M and 4.6s, 20 is
    4.2M and 14s, 22 is 16.8M and 70s. Past that it exhausts memory rather than
    finishing. The configuration product matters too, but far less.
    """
    space, widest, most = 1, None, None
    for a in (spec or {}).get("actors", []):
        lo, hi = int(a.get("lo", 0)), int(a.get("hi", 0))
        name = a.get("label") or a.get("type")
        span = max(0, hi - lo) + 1
        space *= span
        if widest is None or span > widest[1]:
            widest = (name, span)
        if most is None or hi > most[1]:
            most = (name, hi)
    if most and most[1] > MAX_INSTANCES:
        return {"state": "error", "errors": [
            f"{most[0]} at {most[1]} is more than this engine can enumerate. "
            f"GoalShift reasons about every instance separately, so the encoding "
            f"grows exponentially in that number and stops being tractable above "
            f"about {MAX_INSTANCES}. Either give the range you actually care "
            f"about, which is usually small, or switch the engine to z3, which "
            f"counts instead of enumerating."]}
    if space > MAX_CONFIGURATIONS:
        return {"state": "error", "errors": [
            f"Those numbers describe {space:,} configurations, which is more than "
            f"can be enumerated one at a time. The widest range is {widest[0]} at "
            f"{widest[1]} possible counts. Narrow it and try again."]}
    try:
        result = solve_isolated.solve(spec, smt=(engine == "smt"),
                                      goalshift_dir=goalshift_dir)
    except Exception as e:
        return {"bad_request": str(e)}
    if not result.get("ok"):
        return {"state": "error", "errors": result["errors"]}
    found = analyze.findings(spec, result)
    if engine == "smt":
        found += analyze_smt.extra_findings(spec, result, goalshift_dir)
    # Answering the gap questions re-solves, so the marks have to be carried again.
    # A re-run that dropped them would quietly promote an unconfirmed finding to a
    # proved one.
    analyze.provenance(spec, trace or {}, found)
    # The report has to be rebuilt too. Handing back a download written from the
    # pre-answer model would be a quietly wrong document.
    md = report.markdown(spec, result, found, trace or {}, source)
    summ = analyze.summary(spec, result, found)
    export.decorate_findings(found, summ, spec)
    return {"state": "done", "result": result, "findings": found,
            "summary": analyze.summary(spec, result, found), "markdown": md}


_BASELINES = {}          # job id -> proof of the model as the document states it


def _problems(proof):
    return [f for f in proof.get("findings") or [] if f.get("tag") != "note"]


def fix_check(job, fixes, goalshift_dir):
    """Prove the model before and after the accepted fixes.

    Returns which problems the fixes close, which remain, and a suggested fix for
    each remaining problem caused by a part the model allows to be absent."""
    import copy
    spec = job["spec"]
    trace = job.get("trace") or {}
    by_type = {a["type"]: a for a in spec.get("actors", [])}
    after_spec = copy.deepcopy(spec)
    after_by = {a["type"]: a for a in after_spec.get("actors", [])}
    applied, errors = {}, []
    for f in fixes if isinstance(fixes, list) else []:
        t = (f or {}).get("actor")
        if t not in after_by:
            continue
        try:
            lo, hi = int(f.get("lo")), int(f.get("hi"))
        except (TypeError, ValueError):
            errors.append(f"{by_type[t].get('label') or t}: give whole numbers.")
            continue
        if lo < 0 or hi < lo:
            errors.append(f"{by_type[t].get('label') or t}: the most cannot be "
                          f"fewer than the fewest.")
            continue
        a = after_by[t]
        a["lo"], a["hi"] = lo, hi
        a["lo_stated"] = a["hi_stated"] = True
        a["lo_supplied"] = a["hi_supplied"] = True
        a.pop("hi_unknown", None)
        applied[t] = {"lo": lo, "hi": hi}
    if errors:
        return {"state": "error", "errors": errors}
    # GoalShift encodes "at least one" but not "at least two". z3 counts, so use it
    # when a fix asks for more than one and z3 is installed.
    engine = job.get("engine") or "sat"
    if any(v["lo"] > 1 for v in applied.values()):
        if not analyze_smt.available():
            return {"state": "error", "errors": [
                "A fix asks for at least 2 of something. This check can only prove "
                "'at least 0' or 'at least 1' unless z3 is installed."]}
        engine = "smt"
    key = (job.get("id"), engine)
    before = _BASELINES.get(key)
    if before is None:
        before = prove(spec, engine, trace, goalshift_dir)
        if before.get("state") == "done":
            _BASELINES[key] = before
    after = prove(after_spec, engine, trace, goalshift_dir,
                  "the specification with the accepted fixes")
    if after.get("state") != "done":
        return {"state": "error",
                "errors": after.get("errors") or [after.get("bad_request") or "failed"]}
    heads_after = {f.get("headline") for f in _problems(after)}
    closed = ([f.get("headline") for f in _problems(before)
               if f.get("headline") not in heads_after]
              if before.get("state") == "done" else [])
    # A remaining problem caused by an absent part, where the model still allows
    # zero of that part: suggest requiring one.
    label_to_type = {(a.get("label") or a["type"]): a["type"] for a in after_spec["actors"]}
    suggested, seen = [], set()
    for f in _problems(after):
        for c in f.get("causes") or []:
            t = label_to_type.get(c.get("provider"))
            if (c.get("why") == "absent" and t and t not in seen
                    and int(after_by[t].get("lo") or 0) == 0):
                seen.add(t)
                lab = after_by[t].get("label") or t
                hi = max(1, int(after_by[t].get("hi") or 1))
                suggested.append({"id": "finding-" + t, "actor": t, "label": lab,
                                  "lo": 1, "hi": hi, "checkable": True,
                                  "kind": "cardinality",
                                  "sentence": clarify.sentence(lab, 1, hi),
                                  "because": f.get("headline")})
    return {"state": "done", "engine": engine, "applied": applied,
            "before": ({"summary": before.get("summary"),
                        "problems": [f.get("headline") for f in _problems(before)]}
                       if before.get("state") == "done" else None),
            "after": {"summary": after.get("summary"), "findings": after["findings"],
                      "problems": [f.get("headline") for f in _problems(after)],
                      "markdown": after.get("markdown")},
            "closed": closed, "remaining": [f.get("headline") for f in _problems(after)],
            "suggested": suggested}


# ---- what-if -------------------------------------------------------------------

_WHATIF_CACHE = {}           # (job id, counts) -> answer; sliders go back and forth
_WHATIF_MAX = 512


def whatif(job, counts, goalshift_dir):
    """Counts in, broken parts out. Fast enough to call on every slider move.

    `counts` maps a part type to {lo, hi}. Parts not named keep the document's
    numbers. The answer names each part that cannot do its job in some set-up the
    numbers allow, says why in one line, and gives one example set-up."""
    import copy
    spec = copy.deepcopy(job["spec"])
    by = {a["type"]: a for a in spec.get("actors", [])}
    clean = {}
    for t, v in (counts or {}).items():
        if t not in by or not isinstance(v, dict):
            continue
        try:
            lo, hi = int(v.get("lo")), int(v.get("hi"))
        except (TypeError, ValueError):
            return {"state": "error", "errors": ["Counts must be whole numbers."]}
        if lo < 0 or hi < lo:
            return {"state": "error",
                    "errors": [f"{by[t].get('label') or t}: the most cannot be fewer "
                               f"than the fewest."]}
        if hi < 1:
            # The solver models a part that may be absent as 'fewest 0', so 'most 0'
            # would remove the part from the system rather than test its absence.
            return {"state": "error",
                    "errors": [f"{by[t].get('label') or t}: the most must be at least 1. "
                               f"Set the fewest to 0 to test a system without it."]}
        clean[t] = (lo, hi)
        by[t]["lo"], by[t]["hi"] = lo, hi
        by[t]["lo_stated"] = by[t]["hi_stated"] = True
        by[t].pop("hi_unknown", None)
    key = (job.get("id"), json.dumps(sorted(clean.items())))
    if key in _WHATIF_CACHE:
        return _WHATIF_CACHE[key]
    engine = job.get("engine") or "sat"
    if any(lo > 1 for lo, _hi in clean.values()):
        if not analyze_smt.available():
            return {"state": "error", "errors": [
                "At least 2 can only be checked when z3 is installed."]}
        engine = "smt"
    proof = prove(spec, engine, job.get("trace") or {}, goalshift_dir)
    if proof.get("state") != "done":
        return {"state": "error",
                "errors": proof.get("errors") or [proof.get("bad_request") or "failed"]}
    label = {a["type"]: a.get("label") or a["type"] for a in spec["actors"]}
    broken = {}

    def why(c):
        state = {"absent": "none is present",
                 "present but unsatisfied": "it is there but cannot do its own job",
                 "unsatisfiable": "it can never do its job"}.get(c.get("why"), c.get("why"))
        return "Needs %s to %s, and %s." % (c.get("provider"),
                                            (c.get("to") or "").lower(), state)

    for f in proof["findings"]:
        if f.get("tag") == "note":
            continue
        actors = ([f["actor"]] if f.get("actor") else []) + list(f.get("unmet_types") or [])
        for t in actors:
            b = broken.setdefault(t, {"actor": t, "label": label.get(t, t),
                                      "reasons": [], "headlines": [],
                                      "example": f.get("example") or f.get("present") or ""})
            b["headlines"].append(f.get("headline"))
            for c in f.get("causes") or []:
                if c.get("depender") in (None, t):
                    r = why(c)
                    if r not in b["reasons"]:
                        b["reasons"].append(r)
    summ = proof.get("summary") or {}
    out = {"state": "done", "engine": engine, "ok": not broken,
           "configurations": summ.get("configurations"),
           "problems": len([f for f in proof["findings"] if f.get("tag") != "note"]),
           "broken": list(broken.values()),
           "counts": {t: {"lo": a["lo"], "hi": a["hi"]} for t, a in by.items()}}
    if len(_WHATIF_CACHE) >= _WHATIF_MAX:
        _WHATIF_CACHE.pop(next(iter(_WHATIF_CACHE)))
    _WHATIF_CACHE[key] = out
    return out


# ---- fixture mode ---------------------------------------------------------------
# `app.py --fixtures` replays saved analyses instead of calling the AI, so anyone can
# build and test the frontend without a Claude subscription. Everything after the AI
# step is real: step 2 runs the solver, and exports are rendered from the job.

FIXTURES_DIR = os.path.join(HERE, "fixtures")
FIXTURE_STEP_SECONDS = 1.0          # per progress stage, so the progress screen shows
FIXTURE_KEEP = ("state", "engine", "gaps_only", "screen", "spec", "trace", "gaps",
                "gaps_lead", "gaps_markdown", "audit", "findings", "summary", "result",
                "markdown", "writeup", "doc_name", "page_count", "pages_known", "words",
                "page_texts")


def fixture_list():
    try:
        with open(os.path.join(FIXTURES_DIR, "index.json"), encoding="utf-8") as f:
            items = json.load(f)
        return [i for i in items
                if os.path.exists(os.path.join(FIXTURES_DIR, os.path.basename(i["file"])))]
    except Exception:
        return []


def pick_fixture(name, text, page_texts):
    """The fixture the reader chose, else one whose keywords the text contains,
    else the tender for an uploaded PDF and the bottling line for anything else."""
    items = fixture_list()
    by_name = {i["name"]: i for i in items}
    if name in by_name:
        return by_name[name]
    # Count keyword hits rather than taking the first: a substation tender mentions
    # battery chargers, and must still replay the tender, not the charging site.
    low = (text or "").lower()
    scored = [(sum(low.count(w) for w in i.get("match", [])), i) for i in items]
    best = max(scored, key=lambda t: t[0], default=(0, None))
    if best[0] > 0:
        return best[1]
    fallback = by_name.get("tender" if page_texts else "bottling")
    return fallback or (items[0] if items else None)


def replay_job(job_id, text, explain, backend, goalshift_dir, engine="sat",
               screening=True, verifying=True, gaps_only=False, page_texts=None,
               doc_name=None, fixture=None):
    """Stand-in for run_job in fixture mode. Same stages, a saved result."""
    try:
        item = pick_fixture(fixture, text, page_texts)
        if not item:
            set_stage(job_id, "done", state="error", error_kind="crash",
                      errors=["Fixture mode is on, but fixtures/index.json lists no "
                              "saved analyses."])
            return
        with open(os.path.join(FIXTURES_DIR, os.path.basename(item["file"])),
                  encoding="utf-8") as f:
            saved = json.load(f)
        with JOBS_LOCK:
            stages = [s["id"] for s in (JOBS.get(job_id) or {}).get("stages", [])]
        for st in stages:
            set_stage(job_id, st)
            time.sleep(FIXTURE_STEP_SECONDS)
        extra = {k: saved[k] for k in FIXTURE_KEEP if k in saved}
        extra.setdefault("state", "gaps_only")
        set_stage(job_id, "done", fixture=item["name"], **extra)
    except Exception:
        set_stage(job_id, "done", state="error", error_kind="crash",
                  errors=[traceback.format_exc(limit=3)])


class Handler(BaseHTTPRequestHandler):
    server_version = "ReqShift"

    def log_message(self, *a):
        pass

    # ---- plumbing ---------------------------------------------------------
    def _json(self, obj, code=200):
        data = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _file(self, path, ctype):
        with open(path, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _code(self):
        return (self.headers.get("X-Access-Code") or "").strip()

    def _allowed(self, path):
        """With access codes configured, every API route except the two the page
        needs before sign-in requires a valid code."""
        codes = access_codes()
        if not codes or not path.startswith("/api/"):
            return True
        if path in ("/api/backends", "/api/access"):
            return True
        return self._code() in codes

    def _job(self, job_id):
        """load_job, but only the caller's own analyses when codes are in use."""
        job = load_job(job_id)
        if job and access_codes() and job.get("owner") != owner_of(self._code()):
            return None
        return job

    def _body(self):
        n = int(self.headers.get("Content-Length", 0))
        return json.loads(self.rfile.read(n) or b"{}")

    # ---- routes -----------------------------------------------------------
    def do_GET(self):
        u = urlparse(self.path)
        if not self._allowed(u.path):
            return self._json({"error": "An access code is needed.", "access": "required"}, 401)
        q = parse_qs(u.query)
        if u.path in ("/", "/index.html"):
            # The React front end, once built with `npm run build` in frontend/.
            # Without a build the old static landing page still answers, so a fresh
            # clone works before anyone has installed Node.
            built = os.path.join(FRONTEND_DIST, "index.html")
            if os.path.exists(built):
                return self._file(built, "text/html; charset=utf-8")
            return self._file(os.path.join(HERE, "ui", "landing.html"),
                              "text/html; charset=utf-8")
        if u.path in PUBLIC_FILES:
            for root in (FRONTEND_DIST, FRONTEND_PUBLIC):
                path = os.path.join(root, u.path[1:])
                if os.path.isfile(path):
                    return self._file(path, PUBLIC_FILES[u.path])
            return self._json({"error": "not found"}, 404)
        if u.path.startswith("/assets/"):
            # Vite emits flat, hashed filenames. Only serve the bundle asset types.
            name = u.path[len("/assets/"):]
            if not re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*", name):
                return self._json({"error": "not found"}, 404)
            path = os.path.join(FRONTEND_DIST, "assets", name)
            kind = {".js": "application/javascript; charset=utf-8",
                    ".css": "text/css; charset=utf-8",
                    ".woff2": "font/woff2"}.get(os.path.splitext(name)[1])
            if not kind or not os.path.isfile(path):
                return self._json({"error": "not found"}, 404)
            return self._file(path, kind)
        if u.path in ("/app", "/app/", "/app/index.html"):
            return self._file(os.path.join(HERE, "ui", "index.html"),
                              "text/html; charset=utf-8")
        if u.path in ("/reqshift.css", "/components.js"):
            # ReqShift's own design system and component module. They are separate
            # files rather than another 800 lines inside index.html, and separate
            # from shared/ because shared/ is GoalShift's too.
            name = os.path.basename(u.path)
            kind = "text/css" if name.endswith(".css") else "application/javascript"
            return self._file(os.path.join(HERE, "ui", name), kind + "; charset=utf-8")
        if u.path.startswith("/shared/"):
            # The design system lives one level up, outside this project, because
            # GoalShift links the same files.
            name = os.path.basename(u.path)
            root = os.path.join(os.path.dirname(HERE), "shared")
            path = os.path.join(root, name)
            kind = {"css": "text/css", "js": "application/javascript"}.get(
                name.rsplit(".", 1)[-1])
            if not kind or not os.path.exists(path):
                return self._json({"error": "not found"}, 404)
            return self._file(path, kind + "; charset=utf-8")
        if u.path == "/api/access":
            # Is this code valid? The page asks once, then sends it on every call.
            codes = access_codes()
            return self._json({"required": bool(codes),
                               "ok": (not codes) or self._code() in codes,
                               "retention_days": RETENTION_DAYS})
        if u.path == "/api/backends":
            if getattr(self.server, "fixtures", False):
                return self._json({"backends": ["fixtures"], "model": "saved analyses",
                                   "smt": analyze_smt.available(),
                                   "fixtures": [{"name": i["name"], "title": i["title"],
                                                 "about": i.get("about", "")}
                                                for i in fixture_list()]})
            return self._json({"backends": extractor.available_backends(),
                               "model": extractor.MODEL,
                               "smt": analyze_smt.available()})
        if u.path == "/api/examples":
            out = []
            d = os.path.join(HERE, "examples")
            for fn in sorted(os.listdir(d)):
                if fn.endswith(".txt"):
                    text = open(os.path.join(d, fn), encoding="utf-8").read()
                    # Two files can share a first line, so the label comes from the
                    # filename and the first line becomes the tooltip.
                    label = fn[:-4].replace("_", " ").replace("casestudy", "case study")
                    out.append({"name": fn, "words": len(text.split()),
                                "title": label,
                                "subtitle": text.strip().splitlines()[0][:90]})
            return self._json({"examples": out})
        if u.path == "/api/example":
            fn = os.path.basename(q.get("name", [""])[0])
            p = os.path.join(HERE, "examples", fn)
            if not fn.endswith(".txt") or not os.path.exists(p):
                return self._json({"error": "not found"}, 404)
            return self._json({"text": open(p, encoding="utf-8").read()})
        if u.path == "/api/admin/costs":
            # What each analysis cost in API calls. Only with REQSHIFT_ADMIN_TOKEN set
            # on the server and sent back in the X-Admin-Token header.
            token = os.environ.get("REQSHIFT_ADMIN_TOKEN")
            if not token or self.headers.get("X-Admin-Token") != token:
                return self._json({"error": "not found"}, 404)
            rows = []
            for fn in sorted(os.listdir(JOBS_DIR)) if os.path.isdir(JOBS_DIR) else []:
                j = load_job(fn[:-5]) if fn.endswith(".json") else None
                if j and j.get("ai_usage"):
                    rows.append({"id": j["id"], "doc_name": j.get("doc_name"),
                                 "created": j.get("created"), **j["ai_usage"]})
            return self._json({"jobs": rows, "total_usd": round(sum(r["usd"] for r in rows), 2),
                               "model": llm.MODEL, "budget_per_job_usd": llm.JOB_BUDGET_USD})
        if u.path == "/api/jobs":
            # Finished analyses on this server, newest first, for picking the other
            # revision to compare with. Names and counts only, never the content.
            out = []
            try:
                names = sorted(os.listdir(JOBS_DIR), reverse=True)
            except FileNotFoundError:
                names = []
            for fn in names:
                if not fn.endswith(".json"):
                    continue
                j = self._job(fn[:-5])
                if not j or j.get("state") not in ("gaps_only", "done"):
                    continue
                out.append({"id": j["id"], "doc_name": j.get("doc_name") or "Pasted text",
                            "created": j.get("created"),
                            "gaps": sum(1 for g in j.get("gaps") or []
                                        if g.get("confidence") != "possible")})
            out.sort(key=lambda r: r.get("created") or "", reverse=True)
            return self._json({"jobs": out[:200]})
        if u.path == "/api/job":
            job = self._job(q.get("id", [""])[0])
            if not job:
                return self._json({"error": "no such job"}, 404)
            if job.get("state") in ("gaps_only", "done"):
                job = export.decorate(job)
            # The per-page text stays on the server: it is only for finding sections,
            # and sending a whole tender back on every poll would be waste.
            job.pop("page_texts", None)
            job.pop("ai_usage", None)        # operator data, not the customer's
            job.pop("owner", None)
            job["has_upload"] = bool(upload_path(job.get("upload_id")))
            return self._json(job)
        return self._json({"error": "not found"}, 404)

    def do_POST(self):
        u = urlparse(self.path)
        if not self._allowed(u.path):
            return self._json({"error": "An access code is needed.", "access": "required"}, 401)
        try:
            body = self._body()
        except Exception as e:
            return self._json({"error": f"bad request: {e}"}, 400)

        if u.path == "/api/analyze":
            text = (body.get("text") or "").strip()
            if not text:
                return self._json({"error": "empty"}, 400)
            job_id = uuid.uuid4().hex[:12]
            with JOBS_LOCK:
                engine = body.get("engine") or "sat"
                stages = [{"id": s, "label": l} for s, l in STAGES]
                # The page shows whatever the server says, so name the engine here or
                # the solve step claims GoalShift ran when z3 did.
                screening = body.get("screen", True) is not False
                verifying = body.get("verify", True) is not False
                gaps_only = bool(body.get("gaps_only"))
                # Per-page text of an uploaded PDF, used only to put page numbers on
                # quotes. Bounded, because it arrives from the browser.
                page_texts = body.get("pages")
                if not (isinstance(page_texts, list) and len(page_texts) <= 5000
                        and all(isinstance(t, str) for t in page_texts)):
                    page_texts = None
                doc_name = str(body.get("doc_name") or "").strip()[:200] or None
                try:
                    n_read = max(1, min(3, int(body.get("readings") or 1)))
                except (TypeError, ValueError):
                    n_read = 1
                for st in stages:
                    if st["id"] == "solve" and engine == "smt":
                        st["label"] = "z3 proves what follows"
                    if st["id"] == "extract" and n_read > 1:
                        st["label"] = f"AI reads the document {n_read} times"
                if not screening:
                    stages = [st for st in stages if st["id"] != "screen"]
                if not verifying:
                    stages = [st for st in stages if st["id"] != "audit"]
                if not body.get("explain"):
                    stages = [st for st in stages if st["id"] != "write"]
                if gaps_only:
                    # Naming the stage after the deliverable, not after what was skipped.
                    stages = [st for st in stages if st["id"] not in ("solve", "write")]
                    stages.append({"id": "gaps",
                                   "label": "Listing what the document never states"})
                JOBS[job_id] = {"id": job_id, "state": "running", "stage": "read",
                                "stages": stages,
                                "explain": bool(body.get("explain")),
                                "engine": engine,
                                "gaps_only": gaps_only,
                                "readings_asked": n_read,
                                "owner": owner_of(self._code()) if access_codes() else None,
                                "doc_name": doc_name,
                                "words": len(text.split()),
                                "pages_known": bool(page_texts),
                                "page_count": (len(page_texts) if page_texts else None),
                                "page_texts": page_texts,
                                "upload_id": (body.get("upload_id")
                                              if upload_path(body.get("upload_id")) else None),
                                "created": time.strftime("%Y-%m-%dT%H:%M:%S")}
            args = (job_id, text, bool(body.get("explain")),
                    body.get("backend") or "auto", self.server.goalshift_dir,
                    body.get("engine") or "sat", screening, verifying,
                    gaps_only, page_texts, doc_name)
            if getattr(self.server, "fixtures", False):
                t = threading.Thread(target=replay_job, daemon=True, args=args,
                                     kwargs={"fixture": str(body.get("fixture") or "")})
            else:
                t = threading.Thread(target=run_job, daemon=True, args=args,
                                     kwargs={"readings": n_read})
            t.start()
            return self._json({"id": job_id})

        if u.path == "/api/read":
            # A PDF arrives base64 encoded in JSON, because multipart parsing in
            # BaseHTTPRequestHandler is more code than this whole route. The text
            # goes back to the page rather than straight into a job, so the reader
            # sees what was actually read out of their document before paying for
            # an extraction. On a scan they see nothing, which is the truth.
            import base64
            name = os.path.basename(body.get("name") or "document.pdf")
            try:
                raw = base64.b64decode(body.get("data") or "", validate=True)
            except Exception:
                return self._json({"error": "That upload was not readable."}, 400)
            if len(raw) > 25 * 1024 * 1024:
                return self._json({"error": "That file is larger than 25 MB."}, 400)
            try:
                got = intake.read_pdf(name, data=raw)
            except intake.IntakeError as e:
                return self._json({"error": str(e)}, 400)
            except Exception as e:
                return self._json({"error": f"That PDF could not be read: {e}"}, 400)
            # Kept so the report can be handed back as the customer's own PDF with
            # the gaps marked on it. Deleted with the analysis it belongs to.
            upload_id = None
            try:
                os.makedirs(UPLOADS_DIR, exist_ok=True)
                upload_id = uuid.uuid4().hex
                with open(os.path.join(UPLOADS_DIR, upload_id + ".pdf"), "wb") as f:
                    f.write(raw)
            except OSError:
                upload_id = None
            return self._json({"name": name, "text": got["text"],
                               "pages": got["pages"], "notes": got["notes"],
                               "page_texts": got.get("page_texts") or [],
                               "upload_id": upload_id,
                               "words": len(got["text"].split())})

        if u.path == "/api/reanalyze":
            # Re-run the solver on an edited model. No language model involved.
            #
            # This is step 2 of the two-step flow. Step 1 tells the customer which
            # quantities their document never states; they supply those numbers and
            # this route proves what follows from them. The numbers now come from the
            # only party who actually knows them, so nothing here is invented.
            spec = body.get("spec")
            engine = body.get("engine") or "sat"
            trace = body.get("trace") or {}
            supplied = body.get("supplied") or {}
            source = "pasted requirements"
            if supplied:
                source += (f", with {len(supplied)} "
                           f"{'quantity' if len(supplied) == 1 else 'quantities'} "
                           f"supplied by the reader")
            out = prove(spec, engine, trace, self.server.goalshift_dir, source)
            if out.get("bad_request"):
                return self._json({"error": out["bad_request"]}, 400)
            return self._json(out)

        if u.path == "/api/delete":
            job = self._job(str(body.get("id") or ""))
            if not job:
                return self._json({"error": "No such analysis."}, 404)
            return self._json({"deleted": delete_job(job["id"])})

        if u.path == "/api/compare":
            # Rev A against Rev B of the same document: closed, still open, new.
            a_job = self._job(str(body.get("a") or ""))
            b_job = self._job(str(body.get("b") or ""))
            if not a_job or not b_job:
                return self._json({"error": "One of those reports is no longer "
                                            "available."}, 404)
            if (a_job.get("state") not in ("gaps_only", "done")
                    or b_job.get("state") not in ("gaps_only", "done")):
                return self._json({"error": "Both analyses must be finished."}, 400)
            a_job, b_job = export.decorate(a_job), export.decorate(b_job)
            out = readings_mod.compare(a_job.get("gaps"), b_job.get("gaps"))
            out.update({"a": {"id": a_job.get("id"), "doc_name": a_job.get("doc_name"),
                              "created": a_job.get("created")},
                        "b": {"id": b_job.get("id"), "doc_name": b_job.get("doc_name"),
                              "created": b_job.get("created")}})
            if body.get("format") == "pdf":
                try:
                    data = export.compare_pdf(out)
                except export.ExportError as e:
                    return self._json({"error": str(e)}, 400)
                self.send_response(200)
                self.send_header("Content-Type", "application/pdf")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Content-Disposition",
                                 'attachment; filename="ReqShift_revision_comparison_%s.pdf"'
                                 % time.strftime("%Y-%m-%d"))
                self.end_headers()
                self.wfile.write(data)
                return
            return self._json(out)

        if u.path == "/api/whatif":
            job = self._job(str(body.get("id") or ""))
            if not job or not job.get("spec"):
                return self._json({"error": "That report is no longer available."}, 404)
            return self._json(whatif(job, body.get("counts") or {},
                                     self.server.goalshift_dir))

        if u.path == "/api/fix-check":
            # Accepted fixes from the gap cards: apply their counts to the model and
            # prove it again, so a fix never claims to close what the solver still finds.
            job = self._job(str(body.get("id") or ""))
            if not job or not job.get("spec"):
                return self._json({"error": "That report is no longer available."}, 404)
            return self._json(fix_check(job, body.get("fixes") or [],
                                        self.server.goalshift_dir))

        if u.path == "/api/export":
            # The customer's copy of the report, as a file they keep. Built from the
            # saved job, so what is downloaded is what the server produced, plus the
            # step 2 result when the reader supplied numbers.
            job = self._job(str(body.get("id") or ""))
            if not job or job.get("state") not in ("gaps_only", "done"):
                return self._json({"error": "That report is no longer available. "
                                            "Run the analysis again."}, 404)
            fmt = body.get("format")
            if fmt == "annotated-pdf":
                src = upload_path(job.get("upload_id"))
                if not src:
                    return self._json({"error": "The original PDF is not kept for this "
                                                "analysis, so it cannot be annotated. "
                                                "Upload the PDF again."}, 404)
                import annotate
                try:
                    job = export.decorate(job)
                    edits = clarify.apply_edits(job.get("clarifications") or [],
                                                body.get("questions"))
                    data, _placed, _missed = annotate.annotate(
                        open(src, "rb").read(), job.get("gaps") or [],
                        job.get("doc_name") or "specification.pdf", edits)
                except Exception as e:
                    return self._json({"error": f"The PDF could not be annotated: {e}"}, 400)
                stem = re.sub(r"[^A-Za-z0-9]+", "_",
                              os.path.splitext(job.get("doc_name") or "document")[0]).strip("_")
                self.send_response(200)
                self.send_header("Content-Type", "application/pdf")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Content-Disposition",
                                 'attachment; filename="%s_annotated_by_ReqShift.pdf"' % (stem[:60] or "document"))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(data)
                return
            try:
                data, ctype, filename = export.render(
                    job, body.get("proof"), fmt,
                    {"questions": body.get("questions"), "fixes": body.get("fixes")})
            except export.ExportError as e:
                return self._json({"error": str(e)}, 400)
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Content-Disposition",
                             'attachment; filename="%s"' % filename)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return

        if u.path == "/api/save":
            # Write a finished run to disk, same layout the CLI produces.
            outdir = os.path.join(HERE, "out_ui")
            os.makedirs(outdir, exist_ok=True)
            for fn, content in (("model.spec.json", json.dumps(body.get("spec"), indent=1)),
                                ("model.trace.json", json.dumps(body.get("trace"), indent=1)),
                                ("report.md", body.get("markdown") or "")):
                with open(os.path.join(outdir, fn), "w", encoding="utf-8",
                          newline="\n") as f:
                    f.write(content)
            return self._json({"saved": outdir})

        return self._json({"error": "not found"}, 404)


def main():
    ap = argparse.ArgumentParser(description="ReqShift web UI")
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8020")))
    ap.add_argument("--host", default=os.environ.get("REQSHIFT_HOST", "127.0.0.1"),
                    help="address to listen on; 0.0.0.0 inside a container")
    ap.add_argument("--goalshift", default=None)
    ap.add_argument("--no-open", action="store_true")
    ap.add_argument("--fixtures", action="store_true",
                    help="replay saved analyses from fixtures/ instead of calling the "
                         "AI. For frontend work without a Claude subscription.")
    a = ap.parse_args()

    # Refuse to start on a port something else already holds. The default here allows
    # address reuse, so without this check a second server binds happily alongside the
    # first, the stale one keeps answering, and you debug code that is not running.
    probe = socket.socket()
    try:
        if probe.connect_ex(("127.0.0.1", a.port)) == 0:
            print(f"Something is already serving on port {a.port}. Stop it, or pass "
                  f"--port with a free one.")
            return 1
    finally:
        probe.close()

    srv = ThreadingHTTPServer((a.host, a.port), Handler)
    srv.goalshift_dir = a.goalshift
    srv.fixtures = a.fixtures
    # Automatic deletion is for the hosted service. On someone's own machine their
    # analyses are theirs to keep, unless they set a retention period themselves.
    if access_codes() or os.environ.get("REQSHIFT_RETENTION_DAYS"):
        threading.Thread(target=_purge_loop, daemon=True).start()
        print("  retention: analyses and uploads are deleted after %g days" % RETENTION_DAYS)
    url = "http://localhost:%d" % a.port
    print("=" * 60)
    print("  ReqShift  ->  " + url)
    if a.fixtures:
        names = ", ".join(i["name"] for i in fixture_list()) or "NONE FOUND"
        print("  backend:  FIXTURE MODE. Saved analyses are replayed, no AI is called.")
        print("            fixtures: " + names)
    else:
        backends = extractor.available_backends()
        print("  backend:  " + (", ".join(backends) if backends else
                                "NONE. Sign in to Claude Code or set ANTHROPIC_API_KEY."))
    print("  engines:  GoalShift (SAT)" +
          ("  and  z3 (SMT)" if analyze_smt.available() else
           "   [z3 missing, SMT unavailable]"))
    print("  Ctrl+C to stop.")
    print("=" * 60)
    if not a.no_open:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped.")
        srv.server_close()


if __name__ == "__main__":
    main()
