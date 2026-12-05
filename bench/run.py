"""Benchmark: does the gap report find what it should, and only that?

    py -3 bench/run.py                       # every key, 1 reading, 1 run each
    py -3 bench/run.py --readings 3          # with the multi-reading merge
    py -3 bench/run.py --repeat 2            # run each document twice, show spread
    py -3 bench/run.py --only bottling_line  # one document
    py -3 bench/run.py --port 8022           # use a server already running

Every change to the prompts or the gap rules can quietly make results worse. This
runs a fixed set of documents through the real pipeline and scores each report
against an answer key written by a person (bench/keys/*.json):

  found    required gaps the report contains
  missed   required gaps it does not
  extra    reported gaps that match nothing in the key (required or optional)

A key lists what a careful engineer agrees the document never states. Optional
items may be reported or not without penalty. Only gaps more than one reading
agrees on count, the same rule the report's headline uses.

It needs the AI backend (the Claude CLI or an API key) and takes minutes per
document. Results are written to bench/results/ with the date, so a change can be
compared with the last baseline.
"""
import argparse
import datetime
import glob
import json
import os
import subprocess
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def call(base, path, body=None):
    req = urllib.request.Request(base + path,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=120))


def matches(gap, item):
    label = (gap.get("label") or "").lower()
    return any(m in label for m in item["match"])


def score(gaps, key):
    sure = [g for g in gaps if g.get("confidence", "confirmed") != "possible"]
    found = [it for it in key["required"] if any(matches(g, it) for g in sure)]
    missed = [it for it in key["required"] if it not in found]
    known = key["required"] + key["optional"]
    extra = [g for g in sure if not any(matches(g, it) for it in known)]
    return {"found": len(found), "required": len(key["required"]),
            "missed": [it["name"] for it in missed],
            "extra": sorted({"%s (%s)" % (g.get("label"), g.get("kind") or "cardinality")
                             for g in extra}),
            "reported": len(sure)}


def run_one(base, doc, readings):
    text = open(os.path.join(ROOT, "examples", doc), encoding="utf-8").read()
    t0 = time.time()
    jid = call(base, "/api/analyze", {"text": text, "doc_name": doc, "gaps_only": True,
                                      "readings": readings})["id"]
    while True:
        j = call(base, "/api/job?id=" + jid)
        if j.get("state") != "running":
            break
        time.sleep(5)
    return j, time.time() - t0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--readings", type=int, default=1)
    ap.add_argument("--repeat", type=int, default=1)
    ap.add_argument("--only")
    ap.add_argument("--port", type=int, default=0)
    a = ap.parse_args()

    server = None
    port = a.port or 8031
    base = "http://127.0.0.1:%d" % port
    if not a.port:
        server = subprocess.Popen([sys.executable, os.path.join(ROOT, "app.py"),
                                   "--port", str(port), "--no-open"],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(60):
        try:
            call(base, "/api/backends")
            break
        except Exception:
            time.sleep(1)

    rows = []
    try:
        for path in sorted(glob.glob(os.path.join(HERE, "keys", "*.json"))):
            key = json.load(open(path, encoding="utf-8"))
            if a.only and a.only not in key["doc"]:
                continue
            for r in range(a.repeat):
                job, secs = run_one(base, key["doc"], a.readings)
                if job.get("state") not in ("gaps_only", "done"):
                    rows.append({"doc": key["doc"], "run": r + 1, "error": job.get("errors")
                                 or job.get("state"), "seconds": round(secs)})
                    print(key["doc"], "run", r + 1, "FAILED", job.get("errors"), flush=True)
                    continue
                s = score(job.get("gaps") or [], key)
                s.update({"doc": key["doc"], "run": r + 1, "seconds": round(secs)})
                rows.append(s)
                print("%-24s run %d  found %d/%d  extra %d  reported %d  %ds"
                      % (key["doc"], r + 1, s["found"], s["required"], len(s["extra"]),
                         s["reported"], secs), flush=True)
    finally:
        if server:
            server.terminate()

    stamp = datetime.datetime.now().strftime("%Y-%m-%d_%H%M")
    out = os.path.join(HERE, "results", "%s_r%d.json" % (stamp, a.readings))
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"readings": a.readings, "repeat": a.repeat, "rows": rows}, f, indent=1)
    lines = ["| Document | Run | Found | Missed | Extra | Reported | Time |",
             "| -- | -- | -- | -- | -- | -- | -- |"]
    for s in rows:
        if "error" in s:
            lines.append("| %s | %d | failed | | | | %ds |" % (s["doc"], s["run"], s["seconds"]))
            continue
        lines.append("| %s | %d | %d/%d | %s | %s | %d | %ds |" % (
            s["doc"], s["run"], s["found"], s["required"], "; ".join(s["missed"]) or "none",
            "; ".join(s["extra"]) or "none", s["reported"], s["seconds"]))
    md = "\n".join(lines)
    with open(out[:-5] + ".md", "w", encoding="utf-8") as f:
        f.write("Readings per document: %d\n\n%s\n" % (a.readings, md))
    print()
    print(md)
    print("\nSaved", os.path.relpath(out, ROOT))


if __name__ == "__main__":
    main()
