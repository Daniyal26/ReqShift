"""Find the page a quoted sentence came from.

The extraction quotes the document, but it reads the REFLOWED text, where page
breaks, line wraps and hyphenation have been undone. A reader checking a gap opens
the PDF, so the useful answer is a page number. This matches the quote back against
each page's own text, comparing letters and digits only, so a word split across a
line end or a page break still matches.

Never a guess. A quote that cannot be found on any page gets no page number, and
the report then shows the sentence without one rather than a wrong page.
"""
import re

_NON_WORD = re.compile(r"[^0-9a-z]+")


def _norm(s):
    return _NON_WORD.sub("", (s or "").lower())


def _words(s):
    return [w for w in re.split(r"\s+", (s or "").strip()) if w]


def page_index(page_texts):
    """Normalise every page once. The result is what `find_page` searches."""
    return [_norm(t) for t in (page_texts or [])]


def find_page(quote, index):
    """1-based page holding `quote`, or None.

    Tries the whole quote first, then shorter windows of it. A quote that runs over
    a page break is not on any single page whole, but its opening words are, and the
    page it STARTS on is the one a reader should open.
    """
    if not quote or not index:
        return None
    if quote.lower().startswith("implied"):
        return None                      # the extraction's own inference, not a quote
    whole = _norm(quote)
    if len(whole) < 12:
        return None                      # too short to be unique
    hits = [i for i, p in enumerate(index) if whole in p]
    if len(hits) == 1:
        return hits[0] + 1
    words = _words(quote)
    for size in (10, 8, 6):
        if len(words) < size:
            continue
        for start in (0, max(0, len(words) // 2 - size // 2), len(words) - size):
            probe = _norm(" ".join(words[start:start + size]))
            if len(probe) < 20:
                continue
            found = [i for i, p in enumerate(index) if probe in p]
            if len(found) == 1:
                return found[0] + 1
    # Several pages hold the whole sentence, for instance a clause repeated in a
    # summary table. The first is where it is introduced, which is the honest pick.
    return hits[0] + 1 if hits else None
