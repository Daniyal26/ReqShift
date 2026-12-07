"""The customer's copy of a finished analysis, as PDF, Word or Markdown.

Everything here is presentation. Every sentence is taken from fields the analysis
already produced (`gaps.build`, `analyze.findings`), so the downloaded report can
never say more than the screen did. Nothing calls a language model.

PDF uses reportlab and Word uses python-docx. Both are permissively licensed (BSD,
MIT), which matters because this is the part a paying customer receives.
"""
import io
import os
import re
import time
from xml.sax.saxutils import escape


class ExportError(RuntimeError):
    pass


SEVERITIES = ("critical", "high", "medium", "low")

# One sentence each, in plain words, for a reader who has never seen the tool.
# Kept in step with the rules in gaps.py's module docstring.
SEVERITY_MEANS = {
    "critical": "Another part depends on this one, and the document allows it to be "
                "missing completely.",
    "high": "Another part depends on this one, so how many there are decides whether "
            "that work can be done.",
    "medium": "It relies on other parts, so its count changes how much work is "
              "demanded, not whether it is possible.",
    "low": "It is not linked to any other part, so its count changes no outcome.",
}

SEVERITY_COLOR = {"critical": "#B93434", "high": "#B26A00",
                  "medium": "#2F5E8C", "low": "#6B6B6B"}
INK = "#1B1F1D"
MUTED = "#5E6661"
FOREST = "#1F5C42"
LINE = "#DCD8CE"
PAPER = "#F6F4EF"

WHY = {"unsupported": "no sentence in the document states it",
       "added": "it was added by a check rather than read from the text",
       "added-then-rejected": "one check added it and another rejected it",
       "uncorroborated": "a second reading of the document did not find it",
       "assumed-absent": "the document does not say whether this part can be absent"}


# --------------------------------------------------------------------------------
# One neutral description of the report, rendered three ways.
# --------------------------------------------------------------------------------

def _clean(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def _says(g):
    """What the document says about this count, or None when that is 'nothing'."""
    said = _clean(g.get("what_the_document_says"))
    if not said or said.lower().startswith("nothing"):
        return None
    return said


def _dep_words(what, spec):
    """'A_Goal -> B_Goal' as a reader would say it, using the model's own labels."""
    goals = {x.get("name"): x for x in (spec or {}).get("goals", [])}
    actors = {a["type"]: a.get("label") or a["type"] for a in (spec or {}).get("actors", [])}
    if "->" not in str(what):
        return actors.get(what, _clean(what))
    frm, to = [x.strip() for x in str(what).split("->", 1)]
    gf, gt = goals.get(frm), goals.get(to)
    if not gf or not gt:
        return _clean(what)
    who = actors.get(gf.get("owner"), gf.get("owner"))
    whom = actors.get(gt.get("owner"), gt.get("owner"))
    task = _clean(gt.get("label") or to)
    return "%s relies on %s to %s" % (who, whom, task[:1].lower() + task[1:])


def decorate(job):
    """Presentation fields the screen and the downloads share, computed once here so
    the page never re-implements them. Works on jobs saved before these existed."""
    spec = job.get("spec") or {}
    by_actor = {}
    for g in job.get("gaps") or []:
        by_actor.setdefault(g.get("actor"), g)
        g["doubts"] = [{
            "link": _dep_words(r.get("what"), spec),
            "why": WHY.get(r.get("why"), "it could not be confirmed"),
            "note": _clean(r.get("note")),
            "quote": _clean(r.get("quote")),
            "page": r.get("page"),
        } for r in g.get("rests_on") or []]
        q = _clean(g.get("source_the_number_came_from"))
        g["quote"] = "" if q.lower().startswith("implied") else q
        g["says"] = _says(g)
    for item in job.get("gaps_lead") or []:
        g = by_actor.get(item.get("actor")) or {}
        if not item.get("source"):
            item["source"] = g.get("quote") or ""
        if not item.get("page"):
            item["page"] = g.get("page")
    decorate_findings(job.get("findings"), job.get("summary"), spec)
    job["severity_means"] = SEVERITY_MEANS
    import clarify
    job["clarifications"] = clarify.questions(job)
    job["fixes"] = clarify.fixes(job)
    return job


def decorate_findings(found, summary, spec):
    """Plain-language lines for solver findings. Used for the full analysis and for
    the step 2 re-proof, so both read the same on screen and in the downloads."""
    total = (summary or {}).get("configurations")
    for f in found or []:
        v = _finding_view(f, total)
        f["lines"] = v["lines"]
        f["tag"] = "note" if v["info"] else ("proved" if v["proved"] else "unconfirmed")
        for r in f.get("rests_on") or []:
            r["link"] = _dep_words(r.get("what"), spec)
    # Results saved before these counts existed would otherwise say "0 problems are
    # proved" right above the proved problems. Count them from the tags instead.
    if isinstance(summary, dict) and found is not None:
        if summary.get("proved") is None:
            summary["proved"] = sum(1 for f in found if f.get("tag") == "proved")
        if summary.get("unconfirmed") is None:
            summary["unconfirmed"] = sum(1 for f in found if f.get("tag") == "unconfirmed")
    return found


def _gap_view(g):
    v = {
        "severity": g.get("severity", "low"),
        "title": _clean(g.get("label") or g.get("actor")),
        "missing": _clean(g.get("question")),
        "why": _clean(g.get("why_it_matters")),
        "decide": _clean(g.get("to_decide")),
        "quote": _clean(g.get("source_the_number_came_from")),
        "page": g.get("page"),
        "extra": [],
        "doubts": [],
        "confidence": None,
    }
    if (g.get("readings") or 1) > 1:
        v["confidence"] = "%s, found in %d of %d readings" % (
            (g.get("confidence") or "confirmed").capitalize(), g.get("seen_in") or 1,
            g.get("readings"))
    if v["quote"].lower().startswith("implied"):
        v["quote"] = ""
    if g.get("verdict") == "wrong_unit":
        v["extra"].append(
            "A number was read from the document for this (%s), but it counts %s, "
            "not this part. Anyone reading quickly could make the same mistake."
            % (g.get("claimed_bound_that_failed"),
               _says(g) or "something else"))
    elif _says(g):
        v["extra"].append("The document says: " + _says(g))
    if _clean(g.get("note")) and g.get("verdict") != "wrong_unit":
        v["extra"].append(_clean(g.get("note")))
    if _clean(g.get("effect_says")):
        v["extra"].append(_clean(g.get("effect_says")))
    for d in g.get("doubts") or []:
        text = ("Its ranking depends on a link our checks doubted (%s), because %s."
                % (d["link"], d["why"]))
        if d.get("note"):
            text += " " + d["note"]
        v["doubts"].append({"text": text, "quote": d.get("quote"), "page": d.get("page")})
    return v


def _finding_view(f, total=None):
    kind = f.get("kind")
    lines = []
    if f.get("configs") and total:
        lines.append("Happens in %s of %s possible set-ups of the system."
                     % (f["configs"], total))
    elif f.get("configs"):
        lines.append("Happens in %s possible set-ups of the system." % f["configs"])
    if kind == "initial-degraded" and f.get("unmet"):
        lines.append("At start-up, with every part at its minimum, these cannot do "
                     "their job: " + ", ".join(f["unmet"]) + ".")
    for c in f.get("causes") or []:
        state = {"absent": "is missing",
                 "present but unsatisfied": "is there but cannot do its own job",
                 "unsatisfiable": "can never do its job"}.get(c.get("why"), c.get("why"))
        lines.append("Needs %s (%s), which %s." % (c.get("provider"),
                                                   _clean(c.get("to")).lower(), state))
    doubts = [{"text": _clean(r.get("note")), "quote": _clean(r.get("quote")),
               "page": r.get("page")} for r in f.get("rests_on") or []]
    return {"title": _clean(f.get("headline")), "lines": lines,
            "proved": f.get("proved", True), "doubts": doubts,
            "info": kind == "inert-cardinality"}


def build_view(job, proof=None):
    job = decorate(job)
    all_gaps = job.get("gaps") or []
    # Gaps only one of several readings found are reported apart, after the rest.
    gaps = [g for g in all_gaps if g.get("confidence") != "possible"]
    possible = [g for g in all_gaps if g.get("confidence") == "possible"]
    counts = {s: sum(1 for g in gaps if g.get("severity") == s) for s in SEVERITIES}
    created = job.get("created") or time.strftime("%Y-%m-%dT%H:%M:%S")
    view = {
        "doc": job.get("doc_name") or "Pasted requirements",
        "date": created[:10],
        "words": job.get("words"),
        "pages": job.get("page_count"),
        "gap_total": len(gaps),
        "counts": counts,
        "scope_note": None,
        "lead": [],
        "groups": [],
        "possible": [_gap_view(g) for g in possible],
        "readings": max([g.get("readings") or 1 for g in all_gaps] or [1]),
        "findings": None,
    }
    screen = job.get("screen") or {}
    if screen and screen.get("in_scope") is False:
        view["scope_note"] = (
            "This document does not read like a specification for a system whose "
            "parts can vary, so some of these gaps may be deliberate. "
            + _clean(screen.get("reason")))
    for item in job.get("gaps_lead") or []:
        view["lead"].append({
            "severity": item.get("severity"),
            "title": _clean(item.get("label")),
            "text": ("Needed by %s. %s" % (_clean(item.get("supplies")),
                                           _clean(item.get("tail")))).strip(),
            "quote": _clean(item.get("source")), "page": item.get("page")})
    for s in SEVERITIES:
        block = [_gap_view(g) for g in gaps if g.get("severity") == s]
        if block:
            view["groups"].append({"severity": s, "means": SEVERITY_MEANS[s],
                                   "gaps": block})

    source = proof if proof and proof.get("findings") is not None else (
        job if job.get("state") == "done" else None)
    if source is not None:
        summ = source.get("summary") or {}
        total = summ.get("configurations")
        found = source.get("findings") or []
        view["findings"] = {
            "supplied": (proof or {}).get("supplied") or {},
            "labels": {a["type"]: a.get("label") or a["type"]
                       for a in (job.get("spec") or {}).get("actors", [])},
            "configurations": total,
            "proved": summ.get("proved"),
            "unconfirmed": summ.get("unconfirmed"),
            "items": [_finding_view(f, total) for f in found],
        }
    return view


# --------------------------------------------------------------------------------
# Renderers
# --------------------------------------------------------------------------------

def _filename(view, ext):
    stem = os.path.splitext(view["doc"])[0]
    stem = re.sub(r"[^A-Za-z0-9]+", "_", stem).strip("_")[:60] or "specification"
    return "ReqShift_report_%s_%s.%s" % (stem, view["date"], ext)


def render(job, proof, fmt, extras=None):
    extras = extras or {}
    if fmt in ("letter-docx", "letter-pdf"):
        lv = letter_view(job, extras.get("questions"))
        if not lv["questions"]:
            raise ExportError("Every question is switched off, so the letter would be "
                              "empty. Include at least one.")
        if fmt == "letter-pdf":
            return _letter_pdf(lv), "application/pdf", _letter_filename(lv, "pdf")
        return (_letter_docx(lv),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                _letter_filename(lv, "docx"))
    view = build_view(job, proof)
    view["changes"] = _changes(extras.get("fixes"))
    if fmt == "pdf":
        return _pdf(view), "application/pdf", _filename(view, "pdf")
    if fmt == "docx":
        return (_docx(view),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                _filename(view, "docx"))
    if fmt == "md":
        md = job.get("gaps_markdown") or job.get("markdown") or ""
        if view["changes"]:
            md += "\n\n## Proposed changes to the specification\n\n" + "\n".join(
                "%d. %s" % (i, c["sentence"]) for i, c in enumerate(view["changes"], 1))
        if proof and proof.get("markdown"):
            md += "\n\n---\n\n" + proof["markdown"]
        return md.encode("utf-8"), "text/markdown; charset=utf-8", _filename(view, "md")
    raise ExportError("Unknown format. Use pdf, docx or md.")


def _checked_sentence(f):
    out = "The solver checked every one of %s possible set-ups of the system." % format(
        f["configurations"], ",")
    proved, unconfirmed = f.get("proved") or 0, f.get("unconfirmed") or 0
    if proved or unconfirmed:
        out += " %d %s proved" % (proved, "problem is" if proved == 1 else "problems are")
        if unconfirmed:
            out += ", and %d rest on something the document does not state" % unconfirmed
        out += "."
    return out


def _page_ref(page):
    return ("Page %s" % page) if page else ""


# ---- PDF ------------------------------------------------------------------------

def _fonts():
    """A TrueType font with wide Unicode coverage when one is available, because
    specifications quote symbols the PDF base fonts cannot draw."""
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    candidates = [
        ("C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/segoeuib.ttf",
         "C:/Windows/Fonts/segoeuii.ttf"),
        ("C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/arialbd.ttf",
         "C:/Windows/Fonts/ariali.ttf"),
        ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf"),
    ]
    for reg, bold, ital in candidates:
        if all(os.path.exists(p) for p in (reg, bold, ital)):
            try:
                pdfmetrics.registerFont(TTFont("RS", reg))
                pdfmetrics.registerFont(TTFont("RS-Bold", bold))
                pdfmetrics.registerFont(TTFont("RS-Italic", ital))
                from reportlab.pdfbase.pdfmetrics import registerFontFamily
                registerFontFamily("RS", normal="RS", bold="RS-Bold",
                                   italic="RS-Italic", boldItalic="RS-Bold")
                return "RS", "RS-Bold", "RS-Italic"
            except Exception:
                continue
    return "Helvetica", "Helvetica-Bold", "Helvetica-Oblique"


def _pdf(view):
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.lib.units import mm
        from reportlab.platypus import (KeepTogether, Paragraph, SimpleDocTemplate,
                                        Spacer, Table, TableStyle)
    except ImportError:
        raise ExportError("PDF export needs reportlab. Install it with "
                          "`pip install reportlab`.")

    regular, bold, italic = _fonts()
    C = colors.HexColor
    st = {
        "eyebrow": ParagraphStyle("eyebrow", fontName=bold, fontSize=8, leading=10,
                                  textColor=C(FOREST), spaceAfter=4),
        "title": ParagraphStyle("title", fontName=bold, fontSize=22, leading=26,
                                textColor=C(INK), spaceAfter=4),
        "sub": ParagraphStyle("sub", fontName=regular, fontSize=10, leading=14,
                              textColor=C(MUTED)),
        "h2": ParagraphStyle("h2", fontName=bold, fontSize=14, leading=18,
                             textColor=C(INK), spaceBefore=14, spaceAfter=2),
        "means": ParagraphStyle("means", fontName=regular, fontSize=9, leading=12,
                                textColor=C(MUTED), spaceAfter=6),
        "body": ParagraphStyle("body", fontName=regular, fontSize=9.5, leading=13.5,
                               textColor=C(INK)),
        "label": ParagraphStyle("label", fontName=bold, fontSize=7.5, leading=10,
                                textColor=C(MUTED)),
        "card_title": ParagraphStyle("ct", fontName=bold, fontSize=11, leading=14,
                                     textColor=C(INK), spaceAfter=3),
        "quote": ParagraphStyle("quote", fontName=italic, fontSize=9, leading=12.5,
                                textColor=C("#3D4541")),
        "small": ParagraphStyle("small", fontName=regular, fontSize=8.5, leading=11.5,
                                textColor=C(MUTED)),
        "warn": ParagraphStyle("warn", fontName=regular, fontSize=8.5, leading=11.5,
                               textColor=C("#7A4B00")),
        "stat_n": ParagraphStyle("sn", fontName=bold, fontSize=18, leading=20,
                                 alignment=1),
        "stat_l": ParagraphStyle("sl", fontName=bold, fontSize=7.5, leading=9,
                                 alignment=1, textColor=C(MUTED)),
    }
    E = lambda s: escape(str(s or ""))
    W = A4[0] - 36 * mm

    def quote_block(quote, page):
        if not quote:
            return []
        ref = _page_ref(page)
        txt = "\u201c%s\u201d" % E(quote)
        if ref:
            txt += '  <font name="%s" color="%s">%s</font>' % (bold, FOREST, ref)
        t = Table([[Paragraph(txt, st["quote"])]], colWidths=[W - 16 * mm])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), C(PAPER)),
            ("LINEBEFORE", (0, 0), (0, -1), 2, C(LINE)),
            ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        return [Spacer(1, 4), t]

    def card(severity, inner):
        t = Table([["", inner]], colWidths=[3, W - 3])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, 0), C(SEVERITY_COLOR.get(severity, MUTED))),
            ("BOX", (0, 0), (-1, -1), 0.6, C(LINE)),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (1, 0), (1, 0), 10), ("RIGHTPADDING", (1, 0), (1, 0), 10),
            ("TOPPADDING", (1, 0), (1, 0), 8), ("BOTTOMPADDING", (1, 0), (1, 0), 9),
            ("LEFTPADDING", (0, 0), (0, 0), 0), ("RIGHTPADDING", (0, 0), (0, 0), 0),
        ]))
        return KeepTogether([t, Spacer(1, 7)])

    def pill(severity):
        return '<font name="%s" size="7.5" color="%s">%s</font>' % (
            bold, SEVERITY_COLOR.get(severity, MUTED), (severity or "").upper())

    story = [Paragraph("REQSHIFT  \u00b7  SPECIFICATION GAP REPORT", st["eyebrow"]),
             Paragraph(E(view["doc"]), st["title"])]
    meta = ["Prepared %s" % view["date"]]
    if view.get("pages"):
        meta.append("%s pages" % view["pages"])
    if view.get("words"):
        meta.append("%s words analysed" % format(view["words"], ","))
    story += [Paragraph(" \u00b7 ".join(meta), st["sub"]), Spacer(1, 12)]

    cells = [[Paragraph(str(view["gap_total"]), st["stat_n"])]]
    labels = [[Paragraph("GAPS FOUND", st["stat_l"])]]
    for s in SEVERITIES:
        n = view["counts"][s]
        sty = ParagraphStyle("n" + s, parent=st["stat_n"],
                             textColor=C(SEVERITY_COLOR[s] if n else LINE))
        cells[0].append(Paragraph(str(n), sty))
        labels[0].append(Paragraph(s.upper(), st["stat_l"]))
    stats = Table(cells + labels, colWidths=[W / 5] * 5)
    stats.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), C(PAPER)),
        ("LINEAFTER", (0, 0), (-2, -1), 0.6, C(LINE)),
        ("TOPPADDING", (0, 0), (-1, 0), 9), ("BOTTOMPADDING", (0, 1), (-1, 1), 9),
    ]))
    story += [stats, Spacer(1, 8),
              Paragraph("Each gap is a number or fact the design needs that the document "
                        "never states. Somebody will decide it during design. Right now "
                        "that decision is not written down. Every item is checkable: "
                        "search the document and see.", st["small"])]

    if view["scope_note"]:
        story += [Spacer(1, 6), Paragraph("<b>Scope note.</b> " + E(view["scope_note"]),
                                          st["warn"])]

    if view["lead"]:
        story += [Paragraph("Start here", st["h2"]),
                  Paragraph("If you read nothing else, read these.", st["means"])]
        for item in view["lead"]:
            inner = [Paragraph(pill(item["severity"]), st["body"]),
                     Paragraph(E(item["title"]), st["card_title"]),
                     Paragraph(E(item["text"]), st["body"])]
            inner += quote_block(item["quote"], item["page"])
            story.append(card(item["severity"], inner))

    for grp in view["groups"]:
        story += [Paragraph("%s  (%d)" % (grp["severity"].capitalize(), len(grp["gaps"])),
                            st["h2"]),
                  Paragraph(E(grp["means"]), st["means"])]
        for g in grp["gaps"]:
            inner = [Paragraph(E(g["title"]), st["card_title"])]
            if g.get("confidence"):
                inner.append(Paragraph(E(g["confidence"]), st["small"]))
            inner += [Paragraph('<font name="%s" color="%s" size="7.5">WHAT IS MISSING'
                               '</font><br/>%s' % (bold, MUTED, E(g["missing"])),
                               st["body"]),
                     Spacer(1, 3),
                     Paragraph('<font name="%s" color="%s" size="7.5">WHY IT MATTERS'
                               '</font><br/>%s' % (bold, MUTED, E(g["why"])), st["body"])]
            inner += quote_block(g["quote"], g["page"])
            for x in g["extra"]:
                inner += [Spacer(1, 4), Paragraph(E(x), st["small"])]
            inner += [Spacer(1, 4),
                      Paragraph('<font name="%s" color="%s">To decide:</font> %s'
                                % (bold, FOREST, E(g["decide"])), st["body"])]
            for d in g["doubts"]:
                inner += [Spacer(1, 4), Paragraph("<b>Unconfirmed.</b> " + E(d["text"]),
                                                  st["warn"])]
            story.append(card(g["severity"], inner))

    if view.get("possible"):
        story += [Paragraph("Found by only one reading  (%d)" % len(view["possible"]),
                            st["h2"]),
                  Paragraph("The document was read %d times. These gaps appeared in one "
                            "reading only, so they are less certain. Check them before "
                            "acting on them." % view["readings"], st["means"])]
        for g in view["possible"]:
            inner = [Paragraph(E(g["title"]), st["card_title"]),
                     Paragraph(E(g["missing"]), st["body"])]
            inner += quote_block(g["quote"], g["page"])
            story.append(card("low", inner))

    if view.get("changes"):
        story += [Paragraph("Proposed changes to the specification", st["h2"]),
                  Paragraph("Sentences accepted by the reader. Adding them to the "
                            "document closes the gaps they answer.", st["means"])]
        for i, c in enumerate(view["changes"], 1):
            story.append(card("low", [Paragraph("%d. %s" % (i, E(c["sentence"])),
                                                st["body"])]))

    f = view["findings"]
    if f is not None:
        story += [Paragraph("What follows from the numbers", st["h2"])]
        if f["supplied"]:
            parts = []
            for t, v in f["supplied"].items():
                lo, hi = v.get("lo"), v.get("hi")
                rng = str(lo) if lo == hi else "%s to %s" % (lo, hi)
                parts.append("%s: %s" % (f["labels"].get(t, t), rng))
            story.append(Paragraph("Numbers supplied by the reader: "
                                   + E("; ".join(parts)) + ".", st["means"]))
        if f["configurations"]:
            story.append(Paragraph(E(_checked_sentence(f)), st["means"]))
        if not f["items"]:
            story.append(Paragraph("No problems were found with these numbers.",
                                   st["body"]))
        for item in f["items"]:
            sev = "low" if item["info"] else ("critical" if item["proved"] else "high")
            tag = ("NOTE" if item["info"] else
                   ("PROVED" if item["proved"] else "UNCONFIRMED"))
            inner = [Paragraph('<font name="%s" size="7.5" color="%s">%s</font>'
                               % (bold, SEVERITY_COLOR[sev], tag), st["body"]),
                     Paragraph(E(item["title"]), st["card_title"])]
            for line in item["lines"]:
                inner.append(Paragraph(E(line), st["body"]))
            for d in item["doubts"]:
                inner += [Spacer(1, 4), Paragraph(E(d["text"]), st["warn"])]
                inner += quote_block(d["quote"], d["page"])
            story.append(card(sev, inner))

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setFont(regular, 7.5)
        canvas.setFillColor(C(MUTED))
        canvas.drawString(18 * mm, 10 * mm, "ReqShift  \u00b7  " + view["doc"][:90])
        canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, "Page %d" % doc.page)
        canvas.restoreState()

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                            topMargin=16 * mm, bottomMargin=18 * mm,
                            title="ReqShift report: " + view["doc"], author="ReqShift")
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return buf.getvalue()


# ---- Word -----------------------------------------------------------------------

def _docx(view):
    try:
        from docx import Document
        from docx.enum.text import WD_ALIGN_PARAGRAPH
        from docx.oxml import OxmlElement
        from docx.oxml.ns import qn
        from docx.shared import Pt, RGBColor, Cm
    except ImportError:
        raise ExportError("Word export needs python-docx. Install it with "
                          "`pip install python-docx`.")

    def rgb(h):
        h = h.lstrip("#")
        return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))

    doc = Document()
    sec = doc.sections[0]
    sec.left_margin = sec.right_margin = Cm(2)
    sec.top_margin = sec.bottom_margin = Cm(1.8)
    base = doc.styles["Normal"]
    base.font.name = "Calibri"
    base.font.size = Pt(10.5)
    base.paragraph_format.space_after = Pt(3)
    base.paragraph_format.line_spacing = 1.15

    def para(text="", size=None, bold=False, italic=False, color=None, after=None,
             indent=None):
        p = doc.add_paragraph()
        if text:
            r = p.add_run(text)
            r.bold, r.italic = bold, italic
            if size:
                r.font.size = Pt(size)
            if color:
                r.font.color.rgb = rgb(color)
        if after is not None:
            p.paragraph_format.space_after = Pt(after)
        if indent:
            p.paragraph_format.left_indent = Cm(indent)
        return p

    def run(p, text, bold=False, italic=False, color=None, size=None):
        r = p.add_run(text)
        r.bold, r.italic = bold, italic
        if color:
            r.font.color.rgb = rgb(color)
        if size:
            r.font.size = Pt(size)
        return r

    def left_bar(p, color):
        pPr = p._p.get_or_add_pPr()
        bdr = OxmlElement("w:pBdr")
        left = OxmlElement("w:left")
        for k, v in (("w:val", "single"), ("w:sz", "18"), ("w:space", "8"),
                     ("w:color", color.lstrip("#"))):
            left.set(qn(k), v)
        bdr.append(left)
        pPr.append(bdr)

    def quote(q, page):
        if not q:
            return
        p = para(indent=0.5, after=4)
        run(p, "\u201c%s\u201d" % q, italic=True, color="#3D4541", size=9.5)
        if page:
            run(p, "   " + _page_ref(page), bold=True, color=FOREST, size=9)
        left_bar(p, LINE)

    para("REQSHIFT \u00b7 SPECIFICATION GAP REPORT", 8, True, color=FOREST, after=0)
    para(view["doc"], 20, True, color=INK, after=0)
    meta = ["Prepared %s" % view["date"]]
    if view.get("pages"):
        meta.append("%s pages" % view["pages"])
    if view.get("words"):
        meta.append("%s words analysed" % format(view["words"], ","))
    para(" \u00b7 ".join(meta), 10, color=MUTED, after=10)

    table = doc.add_table(rows=2, cols=5)
    table.alignment = 1
    heads = [("GAPS FOUND", view["gap_total"], INK)] + [
        (s.upper(), view["counts"][s], SEVERITY_COLOR[s] if view["counts"][s] else LINE)
        for s in SEVERITIES]
    for i, (lab, n, col) in enumerate(heads):
        c0, c1 = table.cell(0, i), table.cell(1, i)
        p0 = c0.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run(p0, str(n), bold=True, color=col, size=18)
        p1 = c1.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run(p1, lab, bold=True, color=MUTED, size=7.5)
    para(after=4)
    para("Each gap is a number or fact the design needs that the document never states. "
         "Somebody will decide it during design. Right now that decision is not written "
         "down. Every item is checkable: search the document and see.", 9.5, color=MUTED)
    if view["scope_note"]:
        p = para(after=6)
        run(p, "Scope note. ", bold=True, color="#7A4B00", size=9.5)
        run(p, view["scope_note"], color="#7A4B00", size=9.5)

    if view["lead"]:
        doc.add_heading("Start here", level=1)
        para("If you read nothing else, read these.", 9.5, color=MUTED)
        for item in view["lead"]:
            p = para(after=0)
            run(p, (item["severity"] or "").upper() + "  ", bold=True,
                 color=SEVERITY_COLOR.get(item["severity"], MUTED), size=8)
            run(p, item["title"], bold=True, size=11.5)
            left_bar(p, SEVERITY_COLOR.get(item["severity"], MUTED))
            p = para(item["text"], after=2)
            left_bar(p, SEVERITY_COLOR.get(item["severity"], MUTED))
            quote(item["quote"], item["page"])

    for grp in view["groups"]:
        doc.add_heading("%s (%d)" % (grp["severity"].capitalize(), len(grp["gaps"])),
                        level=1)
        para(grp["means"], 9.5, italic=True, color=MUTED, after=6)
        color = SEVERITY_COLOR[grp["severity"]]
        for g in grp["gaps"]:
            p = para(g["title"], 11.5, True, after=1)
            left_bar(p, color)
            if g.get("confidence"):
                p = para(g["confidence"], 9, color=MUTED, after=1)
                left_bar(p, color)
            p = para(after=1)
            run(p, "What is missing: ", bold=True, color=MUTED, size=9.5)
            run(p, g["missing"])
            left_bar(p, color)
            p = para(after=1)
            run(p, "Why it matters: ", bold=True, color=MUTED, size=9.5)
            run(p, g["why"])
            left_bar(p, color)
            quote(g["quote"], g["page"])
            for x in g["extra"]:
                para(x, 9.5, color=MUTED, after=2, indent=0.5)
            p = para(after=2)
            run(p, "To decide: ", bold=True, color=FOREST)
            run(p, g["decide"])
            left_bar(p, color)
            for d in g["doubts"]:
                para("Unconfirmed. " + d["text"], 9.5, color="#7A4B00", indent=0.5)
            para(after=4)

    if view.get("possible"):
        doc.add_heading("Found by only one reading (%d)" % len(view["possible"]), level=1)
        para("The document was read %d times. These gaps appeared in one reading only, "
             "so they are less certain. Check them before acting on them."
             % view["readings"], 9.5, italic=True, color=MUTED, after=6)
        for g in view["possible"]:
            p = para(g["title"], 11, True, after=1)
            left_bar(p, LINE)
            p = para(g["missing"], after=1)
            left_bar(p, LINE)
            quote(g["quote"], g["page"])
            para(after=3)

    if view.get("changes"):
        doc.add_heading("Proposed changes to the specification", level=1)
        para("Sentences accepted by the reader. Adding them to the document closes the "
             "gaps they answer.", 9.5, italic=True, color=MUTED, after=6)
        for i, c in enumerate(view["changes"], 1):
            p = para("%d. %s" % (i, c["sentence"]), after=3)
            left_bar(p, FOREST)

    f = view["findings"]
    if f is not None:
        doc.add_heading("What follows from the numbers", level=1)
        if f["supplied"]:
            parts = []
            for t, v in f["supplied"].items():
                lo, hi = v.get("lo"), v.get("hi")
                parts.append("%s: %s" % (f["labels"].get(t, t),
                                         lo if lo == hi else "%s to %s" % (lo, hi)))
            para("Numbers supplied by the reader: " + "; ".join(parts) + ".", 9.5,
                 color=MUTED)
        if f["configurations"]:
            para(_checked_sentence(f), 9.5, color=MUTED)
        if not f["items"]:
            para("No problems were found with these numbers.")
        for item in f["items"]:
            tag = "NOTE" if item["info"] else ("PROVED" if item["proved"] else
                                               "UNCONFIRMED")
            col = SEVERITY_COLOR["low" if item["info"] else
                                 ("critical" if item["proved"] else "high")]
            p = para(after=1)
            run(p, tag + "  ", bold=True, color=col, size=8)
            run(p, item["title"], bold=True, size=11.5)
            left_bar(p, col)
            for line in item["lines"]:
                p = para(line, after=1)
                left_bar(p, col)
            for d in item["doubts"]:
                para(d["text"], 9.5, color="#7A4B00", indent=0.5)
                quote(d["quote"], d["page"])
            para(after=4)

    for st_name in ("Heading 1",):
        s = doc.styles[st_name]
        s.font.name = "Calibri"
        s.font.size = Pt(14)
        s.font.color.rgb = rgb(INK)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


# --------------------------------------------------------------------------------
# Proposed changes and the clarification letter
# --------------------------------------------------------------------------------

def _changes(fixes):
    """Accepted fix sentences from the page. Text only, bounded, nothing executed."""
    out = []
    for f in fixes if isinstance(fixes, list) else []:
        text = _clean((f or {}).get("sentence"))[:400]
        if text:
            out.append({"sentence": text})
    return out[:200]


def letter_view(job, edits=None):
    import clarify
    created = job.get("created") or time.strftime("%Y-%m-%dT%H:%M:%S")
    qs = clarify.apply_edits(clarify.questions(job), edits)
    return {"doc": job.get("doc_name") or "the specification",
            "date": created[:10], "today": time.strftime("%d %B %Y").lstrip("0"),
            "questions": [q for q in qs if q["include"]]}


def _letter_filename(lv, ext):
    stem = os.path.splitext(lv["doc"])[0]
    stem = re.sub(r"[^A-Za-z0-9]+", "_", stem).strip("_")[:60] or "specification"
    return "Clarification_request_%s_%s.%s" % (stem, time.strftime("%Y-%m-%d"), ext)


def _where(q):
    bits = []
    if q.get("section"):
        bits.append(q["section"])
    if q.get("page"):
        bits.append("Page %s" % q["page"])
    return ", ".join(bits) or "Not located"


LETTER_INTRO = ("In preparing our offer we have reviewed the specification named above. "
                "We kindly ask you to clarify the following points. Each refers to the "
                "section and page of the document, and quotes the passage concerned.")
LETTER_CLOSE = ("We would be grateful for your answers by [date], so that they can be "
                "reflected in our offer. Thank you in advance.")


def _letter_docx(lv):
    try:
        from docx import Document
        from docx.enum.table import WD_TABLE_ALIGNMENT
        from docx.oxml import OxmlElement
        from docx.oxml.ns import qn
        from docx.shared import Cm, Pt, RGBColor
    except ImportError:
        raise ExportError("Word export needs python-docx. Install it with "
                          "`pip install python-docx`.")
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    sec.left_margin = sec.right_margin = Cm(2.2)
    sec.top_margin = sec.bottom_margin = Cm(2)
    base = doc.styles["Normal"]
    base.font.name = "Calibri"
    base.font.size = Pt(10.5)
    base.paragraph_format.space_after = Pt(4)
    grey = RGBColor(0x5E, 0x66, 0x61)

    def p(text="", bold=False, size=None, color=None, after=None, italic=False):
        para = doc.add_paragraph()
        if text:
            r = para.add_run(text)
            r.bold, r.italic = bold, italic
            if size:
                r.font.size = Pt(size)
            if color is not None:
                r.font.color.rgb = color
        if after is not None:
            para.paragraph_format.space_after = Pt(after)
        return para

    p("[Your company name]", bold=True, after=0)
    p("[Address]", color=grey, after=14)
    p("To: [Tendering authority or customer]", after=0)
    p("Date: %s" % lv["today"], after=14)
    p("Request for clarification: %s" % lv["doc"], bold=True, size=13, after=10)
    p("Dear Sir or Madam,", after=6)
    p(LETTER_INTRO, after=10)

    table = doc.add_table(rows=1, cols=4)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    widths = [Cm(1.1), Cm(3.4), Cm(5.6), Cm(6.5)]
    heads = ["No.", "Section, page", "Reference in the specification", "Question"]
    for i, h in enumerate(heads):
        cell = table.rows[0].cells[i]
        cell.width = widths[i]
        r = cell.paragraphs[0].add_run(h)
        r.bold, r.font.size = True, Pt(9.5)
        shd = OxmlElement("w:shd")
        shd.set(qn("w:val"), "clear")
        shd.set(qn("w:fill"), "EEF0EC")
        cell._tc.get_or_add_tcPr().append(shd)
    # Repeat the header row on every page.
    trPr = table.rows[0]._tr.get_or_add_trPr()
    hdr = OxmlElement("w:tblHeader")
    hdr.set(qn("w:val"), "true")
    trPr.append(hdr)
    for q in lv["questions"]:
        cells = table.add_row().cells
        vals = [str(q["n"]), _where(q),
                ("\u201c%s\u201d" % q["quote"]) if q.get("quote") else "No passage quoted",
                q["question"]]
        for i, v in enumerate(vals):
            cells[i].width = widths[i]
            r = cells[i].paragraphs[0].add_run(v)
            r.font.size = Pt(9.5)
            if i == 2:
                r.italic = True
                r.font.color.rgb = grey
    p(after=6)
    p(LETTER_CLOSE, after=14)
    p("Yours faithfully,", after=24)
    p("[Name]", after=0)
    p("[Position]", color=grey)
    doc.core_properties.title = "Request for clarification: " + lv["doc"]
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _letter_pdf(lv):
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.lib.units import mm
        from reportlab.platypus import (Paragraph, SimpleDocTemplate, Spacer, Table,
                                        TableStyle)
    except ImportError:
        raise ExportError("PDF export needs reportlab. Install it with "
                          "`pip install reportlab`.")
    regular, bold, italic = _fonts()
    C = colors.HexColor
    body = ParagraphStyle("b", fontName=regular, fontSize=10, leading=14,
                          textColor=C(INK), spaceAfter=6)
    small = ParagraphStyle("s", parent=body, fontSize=8.8, leading=12, spaceAfter=0)
    quote = ParagraphStyle("q", parent=small, fontName=italic, textColor=C(MUTED))
    head = ParagraphStyle("h", parent=small, fontName=bold)
    title = ParagraphStyle("t", parent=body, fontName=bold, fontSize=13, leading=17,
                           spaceAfter=10)
    muted = ParagraphStyle("m", parent=body, textColor=C(MUTED))
    E = lambda x: escape(str(x or ""))
    W = A4[0] - 40 * mm
    story = [Paragraph("<b>[Your company name]</b>", body),
             Paragraph("[Address]", muted), Spacer(1, 8),
             Paragraph("To: [Tendering authority or customer]", body),
             Paragraph("Date: %s" % E(lv["today"]), body), Spacer(1, 8),
             Paragraph("Request for clarification: %s" % E(lv["doc"]), title),
             Paragraph("Dear Sir or Madam,", body), Paragraph(E(LETTER_INTRO), body),
             Spacer(1, 4)]
    rows = [[Paragraph("No.", head), Paragraph("Section, page", head),
             Paragraph("Reference in the specification", head),
             Paragraph("Question", head)]]
    for q in lv["questions"]:
        rows.append([Paragraph(str(q["n"]), small), Paragraph(E(_where(q)), small),
                     Paragraph(("\u201c%s\u201d" % E(q["quote"])) if q.get("quote")
                               else "No passage quoted", quote),
                     Paragraph(E(q["question"]), small)])
    t = Table(rows, colWidths=[10 * mm, 30 * mm, 0.36 * (W - 40 * mm), 0.64 * (W - 40 * mm)],
              repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), C("#EEF0EC")),
        ("GRID", (0, 0), (-1, -1), 0.5, C(LINE)),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]))
    story += [t, Spacer(1, 10), Paragraph(E(LETTER_CLOSE), body), Spacer(1, 6),
              Paragraph("Yours faithfully,", body), Spacer(1, 22),
              Paragraph("[Name]", body), Paragraph("[Position]", muted)]

    def footer(canvas, doc):
        canvas.saveState()
        canvas.setFont(regular, 7.5)
        canvas.setFillColor(C(MUTED))
        canvas.drawRightString(A4[0] - 20 * mm, 10 * mm, "Page %d" % doc.page)
        canvas.restoreState()

    buf = io.BytesIO()
    SimpleDocTemplate(buf, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm,
                      topMargin=18 * mm, bottomMargin=18 * mm,
                      title="Request for clarification: " + lv["doc"]).build(
        story, onFirstPage=footer, onLaterPages=footer)
    return buf.getvalue()


# --------------------------------------------------------------------------------
# Revision B against revision A
# --------------------------------------------------------------------------------

def compare_pdf(cmp):
    """One page a project manager can forward: what the new revision fixed."""
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import ParagraphStyle
        from reportlab.lib.units import mm
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    except ImportError:
        raise ExportError("PDF export needs reportlab. Install it with "
                          "`pip install reportlab`.")
    regular, bold, italic = _fonts()
    C = colors.HexColor
    E = lambda x: escape(str(x or ""))
    body = ParagraphStyle("b", fontName=regular, fontSize=9.5, leading=13, textColor=C(INK))
    small = ParagraphStyle("s", parent=body, fontSize=8.5, leading=11.5, textColor=C(MUTED))
    h1 = ParagraphStyle("h1", parent=body, fontName=bold, fontSize=18, leading=22, spaceAfter=4)
    h2 = ParagraphStyle("h2", parent=body, fontName=bold, fontSize=12, leading=16,
                        spaceBefore=10, spaceAfter=4)
    a, b = cmp["a"], cmp["b"]
    closed, still, new = cmp["closed"], cmp["still_open"], cmp["new"]
    story = [Paragraph("REQSHIFT  \u00b7  REVISION COMPARISON", ParagraphStyle(
                 "e", parent=small, fontName=bold, textColor=C(FOREST))),
             Paragraph(E(b.get("doc_name") or "New revision"), h1),
             Paragraph("Compared with %s, analysed %s" % (E(a.get("doc_name") or "the earlier "
                       "revision"), E((a.get("created") or "")[:10])), small),
             Spacer(1, 10)]
    stats = Table([[Paragraph("<b>%d</b>" % len(closed), body), Paragraph("<b>%d</b>" % len(still), body),
                    Paragraph("<b>%d</b>" % len(new), body)],
                   [Paragraph("CLOSED", small), Paragraph("STILL OPEN", small), Paragraph("NEW", small)]],
                  colWidths=[55 * mm] * 3)
    stats.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), C(PAPER)),
                               ("TEXTCOLOR", (0, 0), (0, 0), C("#177245")),
                               ("TOPPADDING", (0, 0), (-1, -1), 6),
                               ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    story += [stats, Spacer(1, 4),
              Paragraph("The new revision closes %d of the %d gaps in the earlier one, "
                        "leaves %d open and introduces %d." % (len(closed), cmp["old_total"],
                                                              len(still), len(new)), body)]

    def block(title, items, side, color):
        if not items:
            return
        story.append(Paragraph("%s (%d)" % (title, len(items)), h2))
        for it in items:
            g = it[side]
            line = "<font color='%s'>\u25cf</font> <b>%s</b>  <font color='%s'>%s, %s</font>" % (
                color, E(g.get("label")), MUTED, E(g.get("severity")),
                E(g.get("kind") or "count"))
            story.append(Paragraph(line, body))
            q = _clean(g.get("source_the_number_came_from"))
            if q and not q.lower().startswith("implied"):
                ref = ("  (page %s)" % g["page"]) if g.get("page") else ""
                story.append(Paragraph("\u201c%s\u201d%s" % (E(q[:220]), ref), small))
            story.append(Spacer(1, 3))

    block("Closed by the new revision", closed, "old", "#177245")
    block("Still open", still, "new", "#B45309")
    block("New in this revision", new, "new", "#C4314B")
    buf = io.BytesIO()
    SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                      topMargin=16 * mm, bottomMargin=16 * mm,
                      title="Revision comparison").build(story)
    return buf.getvalue()
