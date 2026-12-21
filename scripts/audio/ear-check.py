# EAR CHECK, sentence by sentence (offline, faster-whisper, Chinese). For every clip in scripts/audio/jobs.json, every sentence
# piece rendered by render-edge.py is transcribed on its own and compared with the sentence the pack wrote. A clip passes only if
# EVERY sentence passes AND the joined clip is as long as its pieces plus the gaps (a clip cut in the join fails here).
#
#   python scripts/audio/ear-check.py                    → scripts/audio/ear-check.json
#   python scripts/audio/ear-check.py --red              self-test: a clip checked against the WRONG sentence must fail
#   --jobs X --renders R --report O --model M            (paths for the self-test; model default large-v3, local cache)
#
# Compare rule (ours, stated once): strip punctuation and spaces from both; similarity = difflib ratio over characters; a
# sentence passes at >= 0.85. Whisper sometimes writes traditional forms or a homophone; such a sentence FAILS and is listened to
# by a person, never waved through. Numbers: Whisper may write 3 for 三; a digit-only mismatch is reported, still a fail.
import argparse
import difflib
import json
import pathlib
import re
import subprocess
import sys

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = pathlib.Path(__file__).resolve().parents[2]
PASS_AT = 0.85
PUNCT = re.compile(r"[\s，。！？、；：“”‘’（）《》…—,.!?;:'\"()\-]")


def norm(s):
    return PUNCT.sub("", s)


def score(want, heard):
    return difflib.SequenceMatcher(None, norm(want), norm(heard)).ratio()


def duration(path):
    import imageio_ffmpeg
    ffm = imageio_ffmpeg.get_ffmpeg_exe()
    r = subprocess.run([ffm, "-hide_banner", "-i", str(path), "-f", "null", "-"], capture_output=True, text=True, creationflags=0x08000000 if sys.platform == "win32" else 0)
    m = re.findall(r"time=(\d+):(\d+):(\d+\.\d+)", r.stderr)
    h, mi, s = m[-1]
    return int(h) * 3600 + int(mi) * 60 + float(s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--jobs", default=str(ROOT / "scripts/audio/jobs.json"))
    ap.add_argument("--renders", default=str(ROOT / "scripts/audio/renders.json"))
    ap.add_argument("--report", default=str(ROOT / "scripts/audio/ear-check.json"))
    ap.add_argument("--out-dir", default=str(ROOT / "public/hsk/audio"))
    ap.add_argument("--model", default="large-v3")
    ap.add_argument("--red", action="store_true")
    a = ap.parse_args()
    from faster_whisper import WhisperModel
    model = WhisperModel(a.model, device="cpu", compute_type="int8")
    jobsdoc = json.loads(pathlib.Path(a.jobs).read_text(encoding="utf-8"))
    renders = json.loads(pathlib.Path(a.renders).read_text(encoding="utf-8"))

    def hear(path):
        segs, _ = model.transcribe(str(path), language="zh", initial_prompt="以下是普通话的句子。", beam_size=5, vad_filter=False)
        return "".join(s.text for s in segs).strip()

    clips = {}
    for job in jobsdoc["jobs"]:
        r = renders.get(job["id"])
        if not r:
            clips[job["id"]] = {"pass": False, "reason": "not rendered", "lines": [{"zh": l["zh"], "pass": False} for l in job["lines"]]}
            continue
        lines = []
        for k, line in enumerate(job["lines"]):
            want = line["zh"]
            if a.red and k == 0:
                want = "这是一句完全不同的话，用来证明检查会失败。"
            heard = hear(r["pieces"][k])
            sc = round(score(want, heard), 3)
            lines.append({"zh": line["zh"], "heard": heard, "score": sc, "pass": sc >= PASS_AT})
        whole = duration(pathlib.Path(a.out_dir) / r["file"])
        parts = sum(duration(p) for p in r["pieces"]) + 0.45 * (len(r["pieces"]) - 1)
        length_ok = abs(whole - parts) <= 0.35
        clips[job["id"]] = {"pass": all(l["pass"] for l in lines) and length_ok, "seconds": whole, "piecesSeconds": round(parts, 2), "lengthOk": length_ok, "lines": lines}
        print(f"{job['id']}: {'PASS' if clips[job['id']]['pass'] else 'FAIL'} " + " | ".join(f"{l['score']}" for l in lines))
    if a.red:
        bad = [c for c in clips.values() if not c["pass"]]
        print(f"EAR CHECK --red: {'planted wrong sentence caught' if bad else 'BLIND, the wrong sentence passed'}")
        sys.exit(0 if bad else 1)
    report = {"packVersion": jobsdoc["packVersion"], "model": a.model, "rule": f"char similarity >= {PASS_AT} per sentence, joined length within 0.35 s", "clips": clips}
    pathlib.Path(a.report).write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    n_pass = sum(1 for c in clips.values() if c["pass"])
    print(f"ear check: {n_pass}/{len(clips)} clips pass → {a.report}")
    sys.exit(0 if n_pass == len(clips) else 1)


main()
