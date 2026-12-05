"""Read a document more than once, and keep what every reading agrees on.

The same 83 page tender gave 26 gaps in one run and 18 in the next. The serious
ones appeared both times, but a customer who runs a document twice and gets two
different numbers stops trusting all of them. A language model reads differently
each time, so one reading is a sample, not a measurement.

This module merges gap lists from several independent readings. Each gap is marked
by how many readings found it:

  confirmed  every reading
  likely     more than one reading, not all
  possible   one reading only

The headline counts confirmed and likely. "Possible" gaps are kept, and shown on
request, because a gap one reading found may still be real: it is just less sure.
"""
import re

import locate

_STOP = {"the", "a", "an", "of", "and", "or", "for", "to", "in", "on", "with", "per",
         "unit", "units", "system", "equipment", "kv", "main", "each"}


def _words(label):
    ws = re.findall(r"[a-z0-9]+", (label or "").lower())
    return {w for w in ws if len(w) > 1 and w not in _STOP}


def _family(kind):
    # Capacity and demand are two halves of one question about the same provider.
    k = kind or "cardinality"
    return "quantity" if k in ("capacity", "demand") else k


def same_gap(a, b):
    """Do two gaps from different readings talk about the same thing?"""
    if _family(a.get("kind")) != _family(b.get("kind")):
        return False
    if a.get("actor") and a.get("actor") == b.get("actor"):
        return True
    wa, wb = _words(a.get("label")), _words(b.get("label"))
    if wa and wb:
        inter = len(wa & wb)
        if inter / len(wa | wb) >= 0.5 or (inter >= 2 and (wa <= wb or wb <= wa)):
            return True
        if inter == 1 and min(len(wa), len(wb)) == 1:
            return True                          # "Printer" vs "Event printer"
    qa = locate._norm(a.get("source_the_number_came_from"))
    qb = locate._norm(b.get("source_the_number_came_from"))
    if len(qa) >= 30 and len(qb) >= 30 and (qa[:60] in qb or qb[:60] in qa):
        return wa & wb != set() or not (wa and wb)
    return False


def merge(primary, others):
    """Mark every gap with how many readings found it.

    All gaps from all readings go into one pool and are grouped: two gaps from
    different readings join a group when they ask about the same part and the same
    kind of number. Grouping the pool, rather than matching every reading against
    one of them, means the answer does not depend on which reading came first.
    A reading that raises the same question twice (one demand gap per connection,
    for instance) still counts once.

    The report keeps the primary reading's version of each group, because the
    primary reading's model is the one the solver and the fixes work on. Groups the
    primary reading never saw are appended in the first version found, marked
    `from_other_reading`, and carry no fix numbers.
    """
    lists = [list(primary)] + [list(o) for o in others]
    readings = len(lists)
    pool = [(r, i, g) for r, lst in enumerate(lists) for i, g in enumerate(lst)]
    parent = list(range(len(pool)))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for x in range(len(pool)):
        for y in range(x + 1, len(pool)):
            if same_gap(pool[x][2], pool[y][2]):
                parent[find(x)] = find(y)
    groups = {}
    for x, item in enumerate(pool):
        groups.setdefault(find(x), []).append(item)

    order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    merged = []
    for members in groups.values():
        seen = len({r for r, _i, _g in members})
        mine = sorted([m for m in members if m[0] == 0], key=lambda m: m[1])
        if mine:
            # Every primary gap stays, even two in one group: they are separate
            # questions on the primary model (a count and a capacity, say).
            reps = [dict(m[2]) for m in mine]
            keep = {}
            for g in reps:
                keep.setdefault((g.get("actor"), g.get("kind")), g)
            reps = list(keep.values())
        else:
            first = min(members, key=lambda m: (order.get(m[2].get("severity"), 9), m[0], m[1]))
            reps = [dict(first[2], from_other_reading=True)]
        for g in reps:
            g["seen_in"] = seen
            g["readings"] = readings
            g["confidence"] = confidence(seen, readings)
            merged.append(g)
    rank = {"confirmed": 0, "likely": 1, "possible": 2}
    merged.sort(key=lambda g: (rank[g["confidence"]], order.get(g.get("severity"), 9),
                               g.get("label") or ""))
    return merged


def confidence(seen, readings):
    if readings <= 1:
        return "confirmed"
    if seen >= readings:
        return "confirmed"
    if seen >= 2:
        return "likely"
    return "possible"


def headline(gaps):
    """The number the report leads with: gaps more than one reading agrees on."""
    return sum(1 for g in gaps if g.get("confidence", "confirmed") != "possible")


def questions_agreed(gaps):
    """Distinct (part, kind) questions more than one reading agrees on."""
    return len({(g.get("label"), g.get("kind")) for g in gaps
                if g.get("confidence", "confirmed") != "possible"})


def compare(old_gaps, new_gaps):
    """Two revisions of one document: which gaps the new one closes, which it
    leaves open, and which it introduces. Gaps only one reading found are left
    out on both sides, so a reading's noise is not reported as a change."""
    sure = lambda gs: [g for g in gs or [] if g.get("confidence", "confirmed") != "possible"]
    old, new = sure(old_gaps), sure(new_gaps)
    used = set()
    still, closed = [], []
    for g in old:
        j = next((j for j, n in enumerate(new) if j not in used and same_gap(g, n)), None)
        if j is None:
            closed.append({"old": g})
        else:
            used.add(j)
            still.append({"old": g, "new": new[j]})
    added = [{"new": n} for j, n in enumerate(new) if j not in used]
    return {"closed": closed, "still_open": still, "new": added,
            "old_total": len(old), "new_total": len(new)}
