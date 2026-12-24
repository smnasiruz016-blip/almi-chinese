# SHORT CLIPS OF TWO SYLLABLES OR MORE that ear-check.py could not confirm. Free transcription writes 一点 for 一点儿, 你 for 您 and guesses
# on short words. Here the model does not write: it SCORES the right text against near-misses, played after a spoken lead-in.
#   1. CHOICE. The clip must be scored best as its own text (or a text of the same sound), among: what ear-check.py wrote, the text with
#      您/你, 哪/那, 吗/吧 exchanged or 儿 left out, and for a single word every word of the list that shares a sound with it.
#   2. CONTROL. Each of the first kind is then spoken by the same voice at the same speed, and must NOT be taken for the right text.
#      So a pair the model cannot tell apart never counts as a pass.
#   3. COMMON WORDS. The model prefers 你好 to 您好 whatever it hears, because 你好 is written more often. When only such a near-miss is
#      scored higher, sound is compared with sound: the clip must favour its own text by at least LEAN more than the near-miss spoken by
#      the same voice does. A clip that really says the near-miss gets a difference of about 0 and fails.
#   4. 儿 AT THE END OF A WORD (哪儿 nǎr). The r pulls the third resonance of the voice down. When step 3 cannot decide between a word and the
#      same word without 儿, it is measured: in the clip it must be at least 15% lower than in the word without 儿 (same voice, same speed).
#   们 is a suffix and is never written alone, so it is judged here, against the words it could be mistaken for.
# Where nothing is a near-miss, the two words that score next are the controls. No control: the clip is not passed here.
# A clip that passes is marked in ear-check.json with "by" and the evidence. Nobody has listened to it.
#
#   python scripts/audio/near-choice.py --jobs J --renders R --report E --sounds pack2026/hsk30_vocab_index.json [--part 1/3] [--merge]
#   python scripts/audio/near-choice.py … --try "女士|zh-CN-XiaoxiaoNeural|-20%" …      judges a new recording, writes nothing
#   python scripts/audio/near-choice.py … --red    every open clip is judged as its near-miss: all must fail
import argparse
import importlib.util
import json
import pathlib
import re
import sys
import tempfile

import numpy as np

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
HERE = pathlib.Path(__file__).resolve().parent


def part(name):
    src = (HERE / name).read_text(encoding="utf-8").replace("\nmain()\n", "\n")
    mod = type(sys)(name)
    mod.__file__ = str(HERE / name)
    exec(compile(src, name, "exec"), mod.__dict__)
    return mod


E, O = part("ear-check.py"), part("one-syllable.py")
LEAN = 2.0
SUFFIX = {"们": ["问", "卖", "慢", "猫", "那"]}
SWAPS = [("您", "你"), ("哪", "那"), ("那", "哪"), ("吗", "吧"), ("儿", "")]


class Near(O.Ear):
    def rank(self, x, texts, times):
        from faster_whisper.audio import pad_or_trim
        g = np.zeros(int(O.SR * 0.45), dtype=np.float32)
        y = np.concatenate([self.lead] + [z for _ in range(times) for z in (g, x)])
        enc = self.m.encode(pad_or_trim(self.m.feature_extractor(y)))
        s = []
        for w in texts:
            r = self.m.model.align(enc, self.tk.sot_sequence, [self.tk.encode(f"{O.LEAD}{'，'.join([w] * times)}。")], int(len(y) / 160))[0]
            s.append((float(np.log(np.maximum(r.text_token_probs, 1e-9)).sum()) / times, w))
        return sorted(s, reverse=True)


def third(x):
    """median third resonance over the last part of the word"""
    y, out = np.interp(np.arange(0, len(x), O.SR / 10000), np.arange(len(x)), x).astype(float), []
    for c in np.linspace(0.6, 0.95, 25):
        i = int(len(y) * c)
        s = y[max(0, i - 150): i + 150]
        if len(s) < 200 or np.abs(s).max() < 0.05 * np.abs(y).max():
            continue
        s = np.append(s[0], s[1:] - 0.95 * s[:-1]) * np.hamming(len(s))
        r, o = np.correlate(s, s, "full")[len(s) - 1:], 12
        a = np.linalg.solve(np.array([[r[abs(p - q)] for q in range(o)] for p in range(o)]) + np.eye(o) * 1e-6 * r[0], r[1: o + 1])
        z = [q for q in np.roots(np.append(1, -a)) if q.imag > 0]
        h = [v for v in sorted(np.angle(q) * 10000 / 2 / np.pi for q in z if -np.log(abs(q)) * 10000 / np.pi < 600) if v > 250]
        if len(h) >= 3:
            out.append(h[2])
    return float(np.median(out)) if out else 0.0


def main():
    ap = argparse.ArgumentParser()
    for o in ("--jobs", "--renders", "--report", "--sounds"):
        ap.add_argument(o, required=True)
    ap.add_argument("--model", default="medium")
    ap.add_argument("--part", default="1/1")
    ap.add_argument("--try", dest="tries", nargs="*")
    ap.add_argument("--merge", action="store_true")
    ap.add_argument("--red", action="store_true")
    a = ap.parse_args()
    read = lambda p: json.loads(pathlib.Path(p).read_text(encoding="utf-8"))
    report, parts = read(a.report), pathlib.Path(tempfile.gettempdir())
    if a.merge:
        for p in parts.glob("near-choice-part-*.json"):
            for i, v in read(p).items():
                report["clips"][i]["lines"][0].update(v)
                report["clips"][i]["pass"] = v["pass"] and report["clips"][i]["lengthOk"]
            p.unlink()
        if "near-choice.py" not in report["rule"]:
            report["rule"] += "; short clips it could not confirm: scripts/audio/near-choice.py"
        pathlib.Path(a.report).write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        ok = sum(c["pass"] for c in report["clips"].values())
        print(f"ear check with short clips: {ok}/{len(report['clips'])} pass")
        sys.exit(0 if ok == len(report["clips"]) else 1)

    sounds = E.load_sounds(a.sounds)
    words = sorted({re.sub(r"\d+$", "", w["word"]) for w in read(a.sounds)["words"] if w["band"] == "1"})
    words = [w for w in words if len(w) > 1]
    ear = Near(a.model, words)
    same = lambda p, q: E.norm(p) == E.norm(q) or E.same_sound(p, q, sounds)

    def judge(x, text, heard, voice, rate, control=True):
        t = E.norm(text)
        near = {t.replace(p, q) for p, q in SWAPS if p in t}
        for one in [heard] if isinstance(heard, str) else heard:
            h = next((z for z in sorted(E.readings_of(E.norm(one))) if re.fullmatch(r"[\u4e00-\u9fff〇]+", z)), "")
            if h and len(h) <= len(t) + 2:
                near.add(h)
        near |= set(SUFFIX.get(t, []))
        near = sorted(z for z in near if z and not same(z, t))
        single = len(t) <= 3
        kin = [w for w in words if single and w != t and any(sounds.get(c, set()) & sounds.get(d, set()) or c == d for c in w for d in t)]
        times = 3 if single else 1
        top = ear.rank(x, [t, *near, *kin], times)
        of = {w: s for s, w in top}
        ok, ev = same(top[0][1], t), f"best of {len(top)}: " + " ".join(f"{w} {s:.1f}" for s, w in top[:3])
        if not control:
            return ok, ev, "best"
        near = near or [w for _, w in top if w != t and not same(w, t)][:2]  # nothing sounds like it: the two words that score next
        if not near or not (ok or top[0][1] in near):
            return False, ev + ("" if near else "; no near-miss to control with"), ""
        how = "best" if ok else "lean"
        good = True
        for z in near:
            spoken = O.speak(z, voice, rate)
            c = {w: s for s, w in ear.rank(spoken, [t, *near, *kin], times)}
            lean = (of[t] - of[z]) - (c[t] - c[z])
            told = lean >= LEAN and (c[z] > c[t] or not ok)
            if not told and lean >= LEAN:
                how, told = "lean", True
            if not told and t.endswith("儿") and z == t[:-1]:
                p, q = third(x), third(spoken)
                told = 0 < p < 0.85 * q
                ev += f"; third resonance at the end {p:.0f} Hz, without 儿 {q:.0f}"
                how = "儿"
            ev += f"; control {z}: clip {of[t] - of[z]:+.1f}, control {c[t] - c[z]:+.1f}{'' if told else ' TOO NEAR'}"
            good = good and told
        return good, ev, how

    if a.tries:
        for s in a.tries:
            text, voice, rate, *heard = s.split("|")  # several heard texts: 学的/绝大
            ok, ev, _ = judge(O.speak(text, voice, rate), text, heard[0].split("/") if heard else [], voice, rate)
            print(f"{'PASS' if ok else 'FAIL'} {text} {voice[6:-6]} {rate} · {ev}", flush=True)
        return
    n, of = map(int, a.part.split("/"))
    renders = read(a.renders)
    todo = [j for j in read(a.jobs)["jobs"] if (not j["lines"][0].get("reading") or j["lines"][0]["zh"] in SUFFIX) and (a.red or not report["clips"][j["id"]]["pass"])]
    if a.red:  # clips confirmed by this script, judged as their near-miss
        todo, blind = [j for j in todo if report["clips"][j["id"]]["lines"][0].get("by", "").count("near-misses")][:8], 0
        for j in todo:
            l = j["lines"][0]
            wrong = next((l["zh"].replace(p, q) for p, q in SWAPS if p in l["zh"]), None) or E.norm(report["clips"][j["id"]]["lines"][0]["heard"])
            ok, ev, _ = judge(O.trim(O.load(renders[j["id"]]["pieces"][0])), wrong, l["zh"], l["voice"], l.get("rate", "+0%"))
            blind += ok
            print(f"{'BLIND' if ok else 'caught'}: {l['zh']} judged as {wrong}")
        print(f"NEAR CHOICE --red: {'FAIL' if blind or not todo else f'all {len(todo)} wrong texts refused'}")
        sys.exit(1 if blind or not todo else 0)
    out = {}
    for j in todo[n - 1:: of]:
        l = j["lines"][0]
        ok, ev, how = judge(O.trim(O.load(renders[j["id"]]["pieces"][0])), l["zh"], report["clips"][j["id"]]["lines"][0].get("heard", ""), l["voice"], l.get("rate", "+0%"))
        out[j["id"]] = {"pass": bool(ok), "evidence": ev, **({"by": {"best": "chosen among near-misses", "lean": "near-misses: nearer to its own text than the near-miss spoken by the same voice", "儿": "near-misses, and the r of 儿 measured"}[how]} if ok else {})}
        print(f"{'PASS' if ok else 'FAIL'} {l['zh']} · {ev}", flush=True)
    (parts / f"near-choice-part-{n}.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")


main()
