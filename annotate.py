"""The customer's own PDF, handed back with the gaps marked on it.

Engineers work in PDFs. This puts a yellow highlight over every sentence a gap
quotes, and a comment on each highlight with the severity, what is missing and the
clarification question. A summary page goes in front. Nothing else in the file
changes: the pages are copied as they are, and the marks are standard PDF
annotations that Acrobat, Edge and Chrome show in their comment panes.

Libraries: pdfplumber to find where each word sits, pypdf to add annotations. Both
are permissively licensed. Never PyMuPDF/fitz: it is AGPL.
"""
import io
import re

import locate


class AnnotateError(RuntimeError):
    pass


SEV_COLOR = {"critical": "f4b6c0", "high": "ffd48a", "medium": "b9d3f0", "low": "e2e2e2"}


def _norm(s):
    return locate._norm(s)


def _find_words(words, quote):
    """The run of words on a page that the quote covers, or []."""
    target = _norm(quote)
    if len(target) < 12:
        return []
    joined, owner = "", []
    for i, w in enumerate(words):
        n = _norm(w["text"])
        joined += n
        owner += [i] * len(n)
    for probe in (target, target[:160], target[:90], target[:50]):
        if len(probe) < 12:
            continue
        at = joined.find(probe)
        if at >= 0:
            first, last = owner[at], owner[min(at + len(probe), len(owner)) - 1]
            return words[first:last + 1]
    return []


def _line_boxes(words, tol=2.5):
    """Group matched words into one box per text line."""
    lines = []
    for w in words:
        for ln in lines:
            if abs(ln["top"] - w["top"]) <= tol:
                ln["x0"] = min(ln["x0"], w["x0"])
                ln["x1"] = max(ln["x1"], w["x1"])
                ln["bottom"] = max(ln["bottom"], w["bottom"])
                break
        else:
            lines.append({"x0": w["x0"], "x1": w["x1"], "top": w["top"], "bottom": w["bottom"]})
    return lines


def _comment(g, question):
    sev = (g.get("severity") or "").upper()
    parts = ["ReqShift gap (%s): %s" % (sev, g.get("label") or "")]
    if g.get("question"):
        parts.append("What is missing: " + g["question"])
    if question:
        parts.append("Question to ask: " + question)
    return "\n\n".join(parts)


def _cover(doc_name, gaps, placed, missed):
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
    from xml.sax.saxutils import escape
    import export
    regular, bold, _italic = export._fonts()
    body = ParagraphStyle("b", fontName=regular, fontSize=10, leading=14)
    small = ParagraphStyle("s", parent=body, fontSize=9, leading=12.5)
    title = ParagraphStyle("t", parent=body, fontName=bold, fontSize=18, leading=22, spaceAfter=6)
    E = lambda x: escape(str(x or ""))
    counts = {}
    for g in gaps:
        counts[g.get("severity")] = counts.get(g.get("severity"), 0) + 1
    story = [Paragraph("REQSHIFT  ·  ANNOTATED SPECIFICATION", ParagraphStyle(
                 "e", parent=small, fontName=bold)),
             Paragraph(E(doc_name), title),
             Paragraph("%d gaps: %s." % (len(gaps), ", ".join(
                 "%d %s" % (counts[s], s) for s in ("critical", "high", "medium", "low")
                 if counts.get(s))), body),
             Spacer(1, 8),
             Paragraph("Every gap is highlighted on the page its sentence comes from. Open "
                       "the comments pane to read what is missing and the question to ask. "
                       "Highlight colours: red for critical, amber for high, blue for medium, "
                       "grey for low.", body),
             Spacer(1, 6),
             Paragraph("%d of %d gaps are marked in the document." % (placed, len(gaps)), body)]
    if missed:
        story += [Spacer(1, 10), Paragraph("<b>Not marked</b> (no quoted sentence, or the "
                                           "sentence could not be found on its page):", small)]
        for g in missed:
            story.append(Paragraph("• %s (%s)" % (E(g.get("label")), E(g.get("severity"))),
                                   small))
    buf = io.BytesIO()
    SimpleDocTemplate(buf, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm,
                      topMargin=20 * mm, bottomMargin=20 * mm,
                      title="Annotated: " + doc_name).build(story)
    return buf.getvalue()


def annotate(pdf_bytes, gaps, doc_name, questions=None):
    """Return the PDF with a highlight and comment per gap, and a summary page."""
    try:
        import pdfplumber
        from pypdf import PdfReader, PdfWriter
        from pypdf.annotations import Highlight
        from pypdf.generic import ArrayObject, FloatObject, NameObject, TextStringObject
    except ImportError:
        raise AnnotateError("The annotated PDF needs pypdf and pdfplumber. Install them "
                            "with `pip install pypdf pdfplumber`.")
    qmap = {q.get("label"): q.get("question") for q in questions or []}
    # Incremental: the customer's bytes stay exactly as they were and the marks are
    # appended after them. A full rewrite grew an 83 page tender by 29%.
    try:
        writer = PdfWriter(io.BytesIO(pdf_bytes), incremental=True)
    except Exception:
        writer = PdfWriter(clone_from=PdfReader(io.BytesIO(pdf_bytes)))
    placed, missed = 0, []
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as plumb:
        words_cache = {}
        for g in gaps:
            page_no = g.get("page")
            quote = g.get("source_the_number_came_from") or ""
            if not page_no or not quote or quote.lower().startswith("implied") \
                    or page_no > len(writer.pages):
                missed.append(g)
                continue
            idx = page_no - 1
            if idx not in words_cache:
                words_cache[idx] = plumb.pages[idx].extract_words(keep_blank_chars=False,
                                                                  use_text_flow=True)
            hit = _find_words(words_cache[idx], quote)
            page = writer.pages[idx]
            if not hit or int(page.get("/Rotate", 0) or 0) % 360:
                missed.append(g)
                continue
            top = float(page.mediabox.top)
            quads, xs, ys = [], [], []
            for ln in _line_boxes(hit):
                x0, x1 = ln["x0"] - 1, ln["x1"] + 1
                y1, y0 = top - ln["top"] + 1, top - ln["bottom"] - 1
                quads += [x0, y1, x1, y1, x0, y0, x1, y0]
                xs += [x0, x1]
                ys += [y0, y1]
            rect = (min(xs), min(ys), max(xs), max(ys))
            ann = Highlight(rect=rect, quad_points=ArrayObject([FloatObject(v) for v in quads]),
                            highlight_color=SEV_COLOR.get(g.get("severity"), "ffeb3b"))
            ann[NameObject("/Contents")] = TextStringObject(_comment(g, qmap.get(g.get("label"))))
            ann[NameObject("/T")] = TextStringObject("ReqShift")
            writer.add_annotation(page_number=idx, annotation=ann)
            placed += 1
    cover = PdfReader(io.BytesIO(_cover(doc_name, gaps, placed, missed)))
    for i, p in enumerate(cover.pages):
        writer.insert_page(p, index=i)
    writer.add_metadata({"/Title": "Annotated: " + doc_name, "/Creator": "ReqShift"})
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue(), placed, len(missed)
