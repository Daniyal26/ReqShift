"""Turn gaps into clarification questions, and propose a fix for each.

A supplier bidding on a tender may send the customer written questions before the
deadline. Every gap ReqShift finds is exactly such a question: a number the design
needs that the document never states. This module words each one the way a bid
engineer would, and builds the sentence that would close it.

Nothing here calls a language model. Every question is built from a gap the analysis
already found, so the letter can never ask about something the report does not show.
"""
import re

import locate

# ---------------------------------------------------------------------------
# Where in the document: the nearest heading above the quoted sentence.
# ---------------------------------------------------------------------------

# "4.2 Scope", "VII. PLCC", "E. Printers", "iii) Bus coupler", "2.1 Scope". A
# heading is short and reads like a title, which is what separates "E. Printers"
# from the numbered sentence "3. Between protection relays and HMI center, the ...".
_HEAD = re.compile(
    r"^\s*((?:\d{1,2}(?:\.\d{1,3}){0,4})|[IVXLC]{1,6}|[A-Z]|[ivx]{1,5}|[a-z])"
    r"([.)]?)\s+([A-Z(][^\n]{1,70})$")


def _heading(line):
    m = _HEAD.match(line)
    if not m:
        return None
    num, punct, rest = m.group(1), m.group(2), m.group(3).strip().rstrip(":.;- ")
    words = rest.split()
    if len(words) > 9 or rest.endswith((",", ";")) or rest.count(",") > 1:
        return None
    if re.match(r"^\d+(\.\d+)?$", num) and "." not in num and len(words) > 6:
        return None                 # "4 nos of relays shall be ..." is a sentence
    if re.search(r"\b(shall|should|must|will|is|are)\b", rest, re.I):
        return None                 # a requirement, not a title
    return ("%s%s %s" % (num, punct or ".", rest)).strip()[:70]


def _line_of(quote, lines):
    """Index of the line where the quote starts, or None."""
    words = [w for w in re.split(r"\s+", quote or "") if w]
    for size in (8, 6, 4):
        if len(words) < size:
            continue
        probe = locate._norm(" ".join(words[:size]))
        if len(probe) < 12:
            continue
        joined, starts = "", []
        for ln in lines:
            starts.append(len(joined))
            joined += locate._norm(ln)
        at = joined.find(probe)
        if at >= 0:
            for i in range(len(starts) - 1, -1, -1):
                if starts[i] <= at:
                    return i
    return None


def find_section(quote, page, page_texts):
    """The heading a reader would cite for this quote, e.g. 'VII. PLCC'. None if
    the page or the quote cannot be found: a wrong clause is worse than none."""
    if not quote or not page or not page_texts or page > len(page_texts):
        return None
    lines = (page_texts[page - 1] or "").splitlines()
    at = _line_of(quote, lines)
    if at is None:
        return None
    for i in range(at, -1, -1):
        h = _heading(lines[i])
        if h:
            return h
    for p in range(page - 2, max(-1, page - 4), -1):     # up to three pages back
        for ln in reversed((page_texts[p] or "").splitlines()):
            h = _heading(ln)
            if h:
                return h
    return None


# ---------------------------------------------------------------------------
# The questions.
# ---------------------------------------------------------------------------

def _clean(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def _quote(g):
    q = _clean(g.get("source_the_number_came_from"))
    return "" if q.lower().startswith("implied") else q


def _relying(g, spec):
    """Labels of the parts that rely on this gap's part, from the model."""
    if not spec or not g.get("actor"):
        return []
    owner = {x["name"]: x.get("owner") for x in spec.get("goals", [])}
    label = {a["type"]: a.get("label") or a["type"] for a in spec.get("actors", [])}
    out = []
    for d in spec.get("deps", []):
        frm, to = owner.get(d.get("from")), owner.get(d.get("to"))
        if to == g["actor"] and frm and frm != to and label.get(frm) not in out:
            out.append(label.get(frm, frm))
    return out


def _list(items, n=3):
    items = list(items)
    if len(items) <= n:
        return ", ".join(items[:-1]) + (" and " if len(items) > 1 else "") + items[-1] if items else ""
    return ", ".join(items[:n]) + " and %d other parts" % (len(items) - n)


def question_text(g, spec=None):
    """One polite, specific question. Short, neutral, asks for one thing."""
    kind = g.get("kind") or "cardinality"
    label = _clean(g.get("label")) or "this part"
    actor = next((a for a in (spec or {}).get("actors", [])
                  if a.get("type") == g.get("actor")), {})
    if kind == "capacity":
        return ("The specification does not state how many units one %s must be able "
                "to serve. Please confirm the required capacity of one %s." % (label, label))
    if kind == "demand":
        base = _clean(g.get("question")).replace("The document says", "The specification states")
        return base + " Please confirm the demand of each."
    if kind == "timing":
        if not g.get("actor"):
            return ("The specification gives durations for some steps but no deadline. "
                    "Please confirm whether there is a time by which the work must be "
                    "completed.")
        return ("The specification sets a deadline for %s but does not state how long "
                "its individual steps take. Please confirm the expected duration of "
                "each step." % label)
    # A missing count.
    if g.get("verdict") == "wrong_unit":
        said = _clean(g.get("what_the_document_says"))
        return ("The specification does not state how many %s are required. The number "
                "given near it counts %s, not the units themselves. Please confirm the "
                "number of %s required." % (label, said or "something else", label))
    relying = _relying(g, spec)
    if g.get("severity") == "critical":
        need = (" %s rel%s on it" % (_list(relying), "ies" if len(relying) == 1 else "y")
                if relying else " other parts rely on it")
        return ("The specification refers to %s but does not state how many are "
                "required, and as written none might be supplied, although%s. Please "
                "confirm the number required and whether at least one is mandatory."
                % (label, need))
    lo = actor.get("lo") or 0
    if lo >= 1:
        return ("The specification refers to %s but does not state the maximum number "
                "required. Please confirm the number of %s to be supplied."
                % (label, label))
    return ("The specification refers to %s but does not state how many are required. "
            "Please confirm the minimum and maximum number of %s." % (label, label))


def gap_id(g, i):
    return "%s-%s-%d" % (re.sub(r"[^A-Za-z0-9]", "", str(g.get("actor") or "system")),
                         g.get("kind") or "cardinality", i)


def questions(job):
    """Every gap as a numbered clarification question, most severe first."""
    spec = job.get("spec") or {}
    pages = job.get("page_texts") or None
    order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    gaps = list(enumerate(job.get("gaps") or []))
    gaps.sort(key=lambda t: (order.get(t[1].get("severity"), 9), t[0]))
    out = []
    for n, (i, g) in enumerate(gaps, 1):
        quote = _quote(g)
        out.append({
            "id": gap_id(g, i),
            "n": n,
            "actor": g.get("actor"),
            "label": _clean(g.get("label")),
            "kind": g.get("kind") or "cardinality",
            "severity": g.get("severity"),
            "page": g.get("page"),
            "section": find_section(quote, g.get("page"), pages),
            "quote": quote,
            "question": question_text(g, spec),
            "confidence": g.get("confidence"),
            "seen_in": g.get("seen_in"),
            "readings": g.get("readings"),
            # Ask only what more than one reading agrees on, unless the reader adds it.
            "include": g.get("confidence") != "possible",
        })
    n = 0
    for q in out:
        n += 1 if q["include"] else 0
        q["n"] = n if q["include"] else None
    return out


def apply_edits(base, edits):
    """The reader's version of the list: their order, their wording, their choice of
    what to include. Unknown ids are ignored, so a stale page cannot inject text
    that matches no gap."""
    if not isinstance(edits, list):
        return base
    by_id = {q["id"]: q for q in base}
    out, seen = [], set()
    for e in edits:
        if not isinstance(e, dict) or e.get("id") not in by_id or e["id"] in seen:
            continue
        q = dict(by_id[e["id"]])
        text = _clean(e.get("question"))
        if text:
            q["question"] = text[:1200]
        q["include"] = e.get("include") is not False
        out.append(q)
        seen.add(e["id"])
    out += [q for q in base if q["id"] not in seen]
    n = 0
    for q in out:
        if q["include"]:
            n += 1
            q["n"] = n
        else:
            q["n"] = None
    return out


# ---------------------------------------------------------------------------
# The fixes: the sentence that would close each gap.
# ---------------------------------------------------------------------------

MAX_INSTANCES = 20


def fix_for(g, spec):
    """A proposed sentence, plus the numbers it sets when the solver can check them.

    Only a missing count can be checked, because only counts are in the model the
    solver proves things about. Capacity and timing fixes are offered as wording."""
    label = _clean(g.get("label")) or "this part"
    kind = g.get("kind") or "cardinality"
    if kind == "capacity":
        return {"sentence": "One %s shall serve at most [N] connected units." % label,
                "lo": None, "hi": None, "checkable": False}
    if kind == "demand":
        return {"sentence": "The demand of each unit on %s shall be stated as [N]." % label,
                "lo": None, "hi": None, "checkable": False}
    if kind == "timing":
        if not g.get("actor"):
            return {"sentence": "All work shall be completed within [time].",
                    "lo": None, "hi": None, "checkable": False}
        return {"sentence": "Each step of %s shall complete within [time]." % label,
                "lo": None, "hi": None, "checkable": False}
    actor = next((a for a in spec.get("actors", []) if a.get("type") == g.get("actor")), None)
    if not actor or g.get("from_other_reading"):
        # A gap only another reading found belongs to a model the solver never saw.
        return {"sentence": "The quantity of %s shall be stated." % label,
                "lo": None, "hi": None, "checkable": False}
    lo = int(actor.get("lo") or 0)
    hi = int(actor.get("hi") if actor.get("hi") is not None else max(lo, 1))
    if _relying(g, spec) and lo == 0:
        lo = 1                       # something relies on it: one must always be there
    hi = max(min(hi, MAX_INSTANCES), lo, 1)
    return {"sentence": sentence(label, lo, hi), "lo": lo, "hi": hi, "checkable": True}


def sentence(label, lo, hi):
    """Worded so the part name never needs a plural: tender part names such as
    'PLCC panel / OPGW end equipment (tele-protection)' cannot be pluralised safely."""
    if lo == hi:
        return "%s shall be provided in a quantity of exactly %d." % (label, lo)
    if lo == 0:
        return "%s may be provided, in a quantity of at most %d." % (label, hi)
    return "%s shall be provided in a quantity of at least %d and at most %d." % (label, lo, hi)


def fixes(job):
    spec = job.get("spec") or {}
    return [dict(fix_for(g, spec), id=gap_id(g, i), actor=g.get("actor"),
                 label=_clean(g.get("label")), kind=g.get("kind") or "cardinality")
            for i, g in enumerate(job.get("gaps") or [])]
