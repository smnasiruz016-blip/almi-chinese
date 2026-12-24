# EAR CHECK, sentence by sentence (offline, faster-whisper, Chinese). For every clip in scripts/audio/jobs.json, every sentence
# piece rendered by render-edge.py is transcribed on its own and compared with the sentence the pack wrote. A clip passes only if
# EVERY sentence passes AND the joined clip is as long as its pieces plus the gaps (a clip cut in the join fails here).
#
#   python scripts/audio/ear-check.py                    → scripts/audio/ear-check.json
#   python scripts/audio/ear-check.py --red              self-test: a clip checked against the WRONG sentence must fail
#   --jobs X --renders R --report O --model M            (paths for the self-test; model default large-v3, local cache)
#   --model medium,large-v3                              the first model hears everything, the next one only what failed so far
#   --sounds pack2026/hsk30_vocab_index.json             for lesson words: the same-sound rule below
#   --workers N                                          clips heard at the same time
#   --keep                                               do not hear again a clip that passed before (never after render-edge.py --all)
#
# Compare rule (ours, stated once): strip punctuation and spaces from both; similarity = difflib ratio over characters; a
# sentence passes at >= 0.85. Whisper sometimes writes traditional forms or a homophone; such a sentence FAILS and is listened to
# by a person, never waved through. Numbers: Whisper may write 3 for 三; a digit-only mismatch is reported, still a fail.
#
# SAME-SOUND RULE (only with --sounds; for lesson clips). A short clip has little context, so Whisper must guess
# between characters that sound the same (他 她 它, 是 事). Such a clip passes when what was heard has as many characters as the text and
# every pair shares a syllable WITH ITS TONE in the official word list's pinyin, and when a number written in digits is the same number.
# Each clip that passed this way says so in the report ("by"), with the text that was heard. A cut or wrong syllable still fails.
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


DIGITS = "零一二三四五六七八九"
SYL = re.compile(r"(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])?[aāáǎàoōóǒòeēéěèiīíǐìuūúǔùüǖǘǚǜ]+(?:ng|n|r)?", re.I)


def numeral(n):
    if n < 10:
        return DIGITS[n]
    if n < 100:
        return ("" if n < 20 else DIGITS[n // 10]) + "十" + (DIGITS[n % 10] if n % 10 else "")
    if n < 1000:
        r = n % 100
        return DIGITS[n // 100] + "百" + ("" if not r else ("零" if r < 10 else "一" if r < 20 else "") + numeral(r))
    return "".join(DIGITS[int(d)] for d in str(n))


def readings_of(heard):
    """what was heard, with every number in digits written the ways it can be said"""
    ways = [lambda m: numeral(int(m[0])), lambda m: "".join(DIGITS[int(d)] for d in m[0]), lambda m: "两" if m[0] == "2" else numeral(int(m[0]))]
    return {re.sub(r"\d+", w, heard) for w in ways}


def load_sounds(path):
    s = {"李": {"lǐ"}}  # a surname the word list does not have; the listener writes 阿李 for 阿里
    for w in json.loads(pathlib.Path(path).read_text(encoding="utf-8"))["words"]:
        word = re.sub(r"\d+$", "", w["word"])
        syl = SYL.findall(w["pinyin"].lower())
        if len(syl) == len(word):
            for c, y in zip(word, syl):
                s.setdefault(c, set()).add(y)
    return s


def same_sound(want, heard, sounds):
    a, b = norm(want).replace("〇", "零"), norm(heard).replace("〇", "零")
    return len(a) == len(b) > 0 and all(x == y or sounds.get(x, set()) & sounds.get(y, set()) for x, y in zip(a, b))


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
    ap.add_argument("--sounds")
    ap.add_argument("--keep", action="store_true")
    ap.add_argument("--workers", type=int, default=1)
    a = ap.parse_args()
    from concurrent.futures import ThreadPoolExecutor
    from faster_whisper import WhisperModel
    sounds = load_sounds(a.sounds) if a.sounds else {}
    jobsdoc = json.loads(pathlib.Path(a.jobs).read_text(encoding="utf-8"))
    renders = json.loads(pathlib.Path(a.renders).read_text(encoding="utf-8"))

    def judge(want, heard):
        """(score, passed, by): by is None for the plain rule, else the rule that let it pass"""
        sc = round(score(want, heard), 3)
        if sc >= PASS_AT:
            return sc, True, None
        for h in readings_of(heard):
            if a.sounds and norm(h).replace("〇", "零") == norm(want).replace("〇", "零"):
                return sc, True, "number in digits"
            if a.sounds and same_sound(want, h, sounds):
                return sc, True, "same sound"
        return sc, False, None

    old = json.loads(pathlib.Path(a.report).read_text(encoding="utf-8"))["clips"] if a.keep and pathlib.Path(a.report).exists() else {}
    kept = {i: c for i, c in old.items() if c["pass"]}
    best = {}  # piece → (heard, score, pass, by, model)
    todo = [(r["pieces"][k], ("这是一句完全不同的话，用来证明检查会失败。" if a.red and k == 0 else line["zh"])) for job in jobsdoc["jobs"] if job["id"] not in kept and (r := renders.get(job["id"])) for k, line in enumerate(job["lines"])]
    for name in a.model.split(","):
        left = [t for t in todo if not best.get(t[0], (0, 0, False))[2]]
        if not left:
            break
        model = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=max(4, 12 // a.workers), num_workers=a.workers)

        def one(t):
            segs, _ = model.transcribe(str(t[0]), language="zh", initial_prompt="以下是普通话的句子。", beam_size=5, vad_filter=False, temperature=0.0, max_new_tokens=80)
            heard = "".join(s.text for s in segs).strip()
            return t, (heard, *judge(t[1], heard), name)

        with ThreadPoolExecutor(a.workers) as ex:
            for t, got in ex.map(one, left):
                if t[0] not in best or got[1] >= best[t[0]][1] or got[2]:
                    best[t[0]] = got
                if len(best) % 20 == 0:
                    print(f"{name}: {len(best)} of {len(todo)} heard", flush=True)
        print(f"{name}: {len(left)} sentence(s) heard, {sum(1 for t in left if best[t[0]][2])} pass", flush=True)
        del model

    clips = {}
    for job in jobsdoc["jobs"]:
        if job["id"] in kept:
            clips[job["id"]] = kept[job["id"]]
            continue
        r = renders.get(job["id"])
        if not r:
            clips[job["id"]] = {"pass": False, "reason": "not rendered", "lines": [{"zh": l["zh"], "pass": False} for l in job["lines"]]}
            continue
        lines = []
        for k, line in enumerate(job["lines"]):
            heard, sc, good, by, name = best[r["pieces"][k]]
            lines.append({"zh": line["zh"], "heard": heard, "score": sc, "pass": good, "model": name, **({"by": by} if by else {})})
        whole = duration(pathlib.Path(a.out_dir) / r["file"])
        parts = sum(duration(p) for p in r["pieces"]) + 0.45 * (len(r["pieces"]) - 1)
        length_ok = abs(whole - parts) <= 0.35
        clips[job["id"]] = {"pass": all(l["pass"] for l in lines) and length_ok, "seconds": whole, "piecesSeconds": round(parts, 2), "lengthOk": length_ok, "lines": lines}
        if not clips[job["id"]]["pass"]:
            print(f"{job['id']}: {'PASS' if clips[job['id']]['pass'] else 'FAIL'} " + " | ".join(f"{l['zh']} → {l['heard']} {l['score']}" for l in lines) + ("" if length_ok else f" length {whole} s, pieces {parts:.2f} s"))
    if a.red:
        bad = [c for c in clips.values() if not c["pass"]]
        print(f"EAR CHECK --red: {'planted wrong sentence caught' if bad else 'BLIND, the wrong sentence passed'}")
        sys.exit(0 if bad else 1)
    report = {"packVersion": jobsdoc["packVersion"], "model": a.model, "rule": f"char similarity >= {PASS_AT} per sentence, joined length within 0.35 s" + ("; same sound with tone, or the same number in digits (field 'by')" if a.sounds else ""), "clips": clips}
    pathlib.Path(a.report).write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    n_pass = sum(1 for c in clips.values() if c["pass"])
    print(f"ear check: {n_pass}/{len(clips)} clips pass → {a.report}")
    sys.exit(0 if n_pass == len(clips) else 1)


main()
