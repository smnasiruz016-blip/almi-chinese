# ONE-SYLLABLE CLIPS. A single syllable has no context, so free transcription (ear-check.py) guesses wildly. This hears the clips that
# ear-check.py could not confirm, in three steps that cannot be guessed:
#   1. SYLLABLE. After a spoken lead-in the clip is played three times; the model then scores EVERY one-character word of the HSK 1
#      list against the sound. The best one must be the same syllable (tone aside).
#   2. TONE. Measured from the pitch line of the clip itself: 1 level, 2 rising, 3 dipping, 4 and neutral falling.
#   3. Only for 的 and 呢: Chinese has no word read "dè" or "nè", so step 1 has nothing right to choose and picks 大 / 那. For these two the
#      consonant must match in step 1 and the VOWEL is measured: its first resonance must lie nearer to 个 热 课 than to 那 大 他,
#      in the same voice at the same speed.
# 们 is a suffix, never written alone, so scoring it against single words does not work: near-choice.py judges it.
# A clip that passes is marked in ear-check.json with "by" and the evidence. Nobody has listened to it; the report says so.
#
#   python scripts/audio/one-syllable.py --jobs J --renders R --report E --sounds pack2026/hsk30_vocab_index.json [--part 1/3]
#   python scripts/audio/one-syllable.py … --red     a clip judged as another word, a clip cut short and a wrong tone must all fail
#   --merge   writes the parts into the report
import argparse
import asyncio
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import unicodedata

import numpy as np

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ROOT = pathlib.Path(__file__).resolve().parents[2]
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
LEAD, LEAD_VOICE, SR = "请跟我读这个字。", "zh-CN-XiaoxiaoNeural", 16000
ALSO = {"谁": {"shui"}}  # a second standard reading that the list does not give (shéi, shuí); never used to pass 谁 itself
NO_NEIGHBOUR = {"的": "d", "呢": "n"}
MARKS = {"\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4}


def syllable(reading):
    d = unicodedata.normalize("NFD", reading.lower())
    tone = next((MARKS[c] for c in d if c in MARKS), 0)
    return unicodedata.normalize("NFC", "".join(c for c in d if c not in MARKS)).strip(), tone


def load(path, rate=SR):
    import imageio_ffmpeg
    r = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-loglevel", "error", "-i", str(path), "-ar", str(rate), "-ac", "1", "-f", "s16le", "-"], capture_output=True, creationflags=NO_WINDOW)
    return np.frombuffer(r.stdout, np.int16).astype(np.float32) / 32768


def trim(x):
    """without the quiet at both ends; a clip and the recordings it is compared with are always trimmed alike"""
    loud = np.where(np.abs(x) > 0.004)[0]
    return x[loud[0]:loud[-1]]


def speak(text, voice, rate="+0%"):
    import edge_tts
    p = pathlib.Path(tempfile.gettempdir()) / f"one-syllable-{abs(hash((text, voice, rate)))}.mp3"
    asyncio.run(edge_tts.Communicate(text, voice, rate=rate).save(str(p)))
    x = load(p)
    p.unlink()
    return trim(x)


def pitch(x):
    n, out = int(SR * 0.04), []
    for i in range(0, len(x) - n, n // 4):
        s = x[i:i + n] - x[i:i + n].mean()
        if np.sqrt((s ** 2).mean()) < 0.01:
            continue
        a = np.correlate(s, s, "full")[n - 1:]
        lo, hi = SR // 450, SR // 75
        k = lo + int(np.argmax(a[lo:hi]))
        if a[k] > 0.5 * a[0]:
            out.append(SR / k)
    f = np.array(out)
    return f[(f > 0.62 * np.median(f)) & (f < 1.6 * np.median(f))] if len(f) else f


def tone_ok(x, tone, after_third=False):
    f = pitch(x)
    if len(f) < 10:
        return False, "too short to measure"
    f = np.convolve(f, np.ones(3) / 3, "valid")
    k, start, end, low, high = len(f), f[: len(f) // 6 + 1].mean(), f[-(len(f) // 6 + 1):].mean(), f.min(), f.max()
    at = int(f.argmin()) / k
    shape = f"pitch {start:.0f}→{low:.0f}→{end:.0f} Hz"
    if tone == 0 and after_third:  # cut out after a third-tone syllable, where the neutral tone is short and level, not falling
        return high / low < 1.25, shape
    if tone == 1:
        return high / low < 1.2, shape
    if tone == 2:
        return end / low > 1.12 and at < 0.55, shape
    if tone == 3:
        return 0.15 < at < 0.85 and start / low > 1.03 and end / low > 1.03 and high / low < 1.45, shape
    return end / high < 0.85 and f.argmax() / k < 0.6, shape


def vowel(x):
    """median first resonance over the middle of the clip"""
    y = np.interp(np.arange(0, len(x), SR / 10000), np.arange(len(x)), x).astype(float)
    out = []
    for c in np.linspace(0.4, 0.7, 11):
        i = int(len(y) * c)
        s = y[max(0, i - 150): i + 150]
        s = np.append(s[0], s[1:] - 0.95 * s[:-1]) * np.hamming(len(s))
        r, o = np.correlate(s, s, "full")[len(s) - 1:], 12
        a = np.linalg.solve(np.array([[r[abs(p - q)] for q in range(o)] for p in range(o)]) + np.eye(o) * 1e-6 * r[0], r[1: o + 1])
        z = [q for q in np.roots(np.append(1, -a)) if q.imag > 0]
        f = sorted(np.angle(q) * 10000 / 2 / np.pi for q in z if -np.log(abs(q)) * 10000 / np.pi < 500)
        f = [h for h in f if h > 250]
        if f:
            out.append(f[0])
    return float(np.median(out)) if out else 0.0


class Ear:
    def __init__(self, name, words):
        from faster_whisper import WhisperModel
        from faster_whisper.tokenizer import Tokenizer
        self.m = WhisperModel(name, device="cpu", compute_type="int8", cpu_threads=5)
        self.tk = Tokenizer(self.m.hf_tokenizer, True, task="transcribe", language="zh")
        self.words, self.lead = words, speak(LEAD, LEAD_VOICE)

    def best(self, x):
        from faster_whisper.audio import pad_or_trim
        g = np.zeros(int(SR * 0.45), dtype=np.float32)
        y = np.concatenate([self.lead, g, x, g, x, g, x])
        enc = self.m.encode(pad_or_trim(self.m.feature_extractor(y)))
        s = []
        for w in self.words:
            r = self.m.model.align(enc, self.tk.sot_sequence, [self.tk.encode(f"{LEAD}{w},{w},{w}。")], int(len(y) / 160))[0]
            s.append((float(np.log(np.maximum(r.text_token_probs, 1e-9)).sum()), w))
        return [w for _, w in sorted(s, reverse=True)]


def judge(ear, x, word, reading, sound, voice, rate, refs, after_third=False):
    syl, tone = syllable(reading)
    top = ear.best(x)[:3]
    good, shape = tone_ok(x, tone, after_third)
    heard = {syllable(p)[0] for p in sound[top[0]]} | (ALSO.get(top[0], set()) if word != top[0] else set())
    ev = f"best of {len(ear.words)} words: {' '.join(top)}; tone {tone or 'neutral'}: {shape}"
    if syl in heard:
        return good, "syllable chosen, tone measured", ev
    if word in NO_NEIGHBOUR and any(h.startswith(NO_NEIGHBOUR[word]) for h in heard):
        if (voice, rate) not in refs:
            refs[(voice, rate)] = [np.mean([vowel(speak(w, voice, rate)) for w in ws]) for ws in ("个热课", "那大他")]
            if refs[(voice, rate)][1] < 1.4 * refs[(voice, rate)][0]:
                raise SystemExit(f"{voice}: the vowel measure cannot tell 个 from 那 in this voice; choose another voice for {word}")
        e, a = refs[(voice, rate)]
        v = vowel(x)
        return good and abs(v - e) < abs(v - a), "consonant chosen, vowel and tone measured", f"{ev}; vowel {v:.0f} Hz (个 热 课 {e:.0f}, 那 大 他 {a:.0f})"
    return False, None, ev


def main():
    ap = argparse.ArgumentParser()
    for o in ("--jobs", "--renders", "--report", "--sounds"):
        ap.add_argument(o, required=True)
    ap.add_argument("--model", default="small")
    ap.add_argument("--part", default="1/1")
    ap.add_argument("--red", action="store_true")
    ap.add_argument("--merge", action="store_true")
    a = ap.parse_args()
    read = lambda p: json.loads(pathlib.Path(p).read_text(encoding="utf-8"))
    report, parts = read(a.report), pathlib.Path(tempfile.gettempdir())
    if a.merge:
        for p in parts.glob("one-syllable-part-*.json"):
            for i, v in read(p).items():
                report["clips"][i]["lines"][0].update(v)
                report["clips"][i]["pass"] = v["pass"] and report["clips"][i]["lengthOk"]
            p.unlink()
        report["rule"] += "; one-syllable clips it could not confirm: scripts/audio/one-syllable.py"
        pathlib.Path(a.report).write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        ok = sum(c["pass"] for c in report["clips"].values())
        print(f"ear check with one-syllable clips: {ok}/{len(report['clips'])} pass")
        sys.exit(0 if ok == len(report["clips"]) else 1)
    sound = {}
    for w in read(a.sounds)["words"]:
        c = re.sub(r"\d+$", "", w["word"])
        if len(c) == 1:
            sound.setdefault(c, set()).add(w["pinyin"].strip())
    words = sorted({re.sub(r"\d+$", "", w["word"]) for w in read(a.sounds)["words"] if w["band"] == "1"} & set(sound))
    ear, refs, renders = Ear(a.model, words), {}, read(a.renders)
    jobs = [j for j in read(a.jobs)["jobs"] if j["lines"][0].get("reading")]
    if a.red:
        by = {j["lines"][0]["zh"]: j for j in jobs}
        clip = lambda z: trim(load(renders[by[z]["id"]]["pieces"][0]))
        x = clip("口")
        faults = {"口 judged as 狗": judge(ear, x, "狗", "gǒu", sound, "", "", refs)[0], "口 cut after 40%": judge(ear, x[: int(len(x) * 0.4)], "口", "kǒu", sound, "", "", refs)[0], "口 with a falling tone wanted": judge(ear, x, "口", "kòu", sound, "", "", refs)[0]}
        good = judge(ear, x, "口", "kǒu", sound, "", "", refs)[0]
        for k, v in faults.items():
            print(f"{'BLIND' if v else 'caught'}: {k}")
        print(f"ONE SYLLABLE --red: {'planted faults caught, and the good clip passes' if good and not any(faults.values()) else 'FAIL'}")
        sys.exit(0 if good and not any(faults.values()) else 1)
    n, of = map(int, a.part.split("/"))
    todo, out = [j for j in jobs if not report["clips"][j["id"]]["pass"] and j["lines"][0]["zh"] != "们"][n - 1:: of], {}
    for j in todo:
        l = j["lines"][0]
        ok, how, ev = judge(ear, trim(load(renders[j["id"]]["pieces"][0])), l["zh"], l["reading"], sound, l["voice"], l.get("rate", "+0%"), refs, bool(l.get("from")))
        out[j["id"]] = {"pass": bool(ok), "evidence": ev, **({"by": how} if ok else {})}
        print(f"{'PASS' if ok else 'FAIL'} {l['zh']} {l['reading']} · {ev}", flush=True)
    (parts / f"one-syllable-part-{n}.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


main()
