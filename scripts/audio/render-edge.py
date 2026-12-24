# Render the listening / speaking clips ONCE with the free Microsoft Edge zh-CN voices (edge-tts: no key, no account, no per-play
# cost). The app only plays the files; nothing is rendered at runtime and no browser speech voice is ever used.
#
#   python scripts/audio/render-edge.py                 render every job that has no file yet (jobs from scripts/audio/jobs.json)
#   python scripts/audio/render-edge.py --all           re-render all
#   python scripts/audio/render-edge.py --jobs X --out-dir Y --pieces-dir Z --report R     (used by the self-test)
#
# Needs: pip install edge-tts imageio-ffmpeg
#
# EVERY SENTENCE IS RENDERED ON ITS OWN (one edge-tts call per line), kept as a piece for the ear check, then the pieces are
# joined with 0.45 s of silence. A whole-clip check missed six cut sentences in another product (edge-tts returned audio that
# stopped early); a piece per sentence is what lets scripts/audio/ear-check.py hear each one. Speaker labels are never in the
# text (the pack validator refuses them). Output 24 kHz mono 48 kbit/s MP3.
import argparse
import asyncio
import json
import pathlib
import re
import subprocess
import sys

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

import edge_tts
import imageio_ffmpeg

ROOT = pathlib.Path(__file__).resolve().parents[2]
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
GAP = 0.45
ALLOWED = {"zh-CN-XiaoxiaoNeural", "zh-CN-XiaoyiNeural", "zh-CN-YunxiNeural", "zh-CN-YunjianNeural", "zh-CN-YunyangNeural", "zh-CN-YunxiaNeural"}


def ff(args):
    r = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True, creationflags=NO_WINDOW)
    if r.returncode != 0:
        raise SystemExit(f"ffmpeg failed: {r.stderr[-400:]}")


def duration(path):
    r = subprocess.run([FFMPEG, "-hide_banner", "-i", str(path), "-f", "null", "-"], capture_output=True, text=True, creationflags=NO_WINDOW)
    m = re.findall(r"time=(\d+):(\d+):(\d+\.\d+)", r.stderr)
    if not m:
        raise SystemExit(f"could not read the duration of {path}")
    h, mi, s = m[-1]
    return int(h) * 3600 + int(mi) * 60 + float(s)


async def synth(text, voice, path, rate="+0%", pitch="+0Hz"):
    last = None
    for _ in range(20):
        try:
            await asyncio.wait_for(edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(str(path)), timeout=60)
            if path.stat().st_size > 0:
                return
        except Exception as e:  # edge-tts drops connections now and then; short retries get through
            last = e
        await asyncio.sleep(1.5)
    raise SystemExit(f"edge-tts failed for {voice}: {last}")


def trim(mp3, wav):
    """silence off both ends, but 80 ms stay: a soft consonant (the j of 觉) begins below the threshold and would be cut off"""
    end = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.08"
    ff(["-i", str(mp3), "-ar", "24000", "-ac", "1", "-af", f"{end},areverse,{end},areverse", str(wav)])


def last_syllable(path):
    """keep what follows the silence before the last consonant; refuse a phrase that has no real silence there"""
    import wave
    import numpy as np
    with wave.open(str(path)) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16)
    n = 240
    e = np.array([np.sqrt((x[i:i + n].astype(float) ** 2).mean()) for i in range(0, len(x) - n, n)])
    a, b = int(len(e) * 0.3), int(len(e) * 0.8)
    k = a + int(e[a:b].argmin())
    if e[k] > 0.01 * e.max():
        raise SystemExit(f"{path}: no silence before the last syllable, it cannot be cut out cleanly")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(24000)
        w.writeframes(x[k * n:].tobytes())


async def render(job, out_dir, pieces_dir):
    pdir = pieces_dir / job["id"]
    pdir.mkdir(parents=True, exist_ok=True)
    wavs = []
    for k, line in enumerate(job["lines"]):
        if line["voice"] not in ALLOWED:
            raise SystemExit(f"{job['id']}: voice {line['voice']} is not one of the free zh-CN voices")
        mp3 = pdir / f"{k:02d}.mp3"
        await synth(line.get("from", line["zh"]), line["voice"], mp3, line.get("rate", "+0%"), line.get("pitch", "+0Hz"))
        wav = pdir / f"{k:02d}.wav"
        trim(mp3, wav)
        if line.get("from"):  # this one syllable, cut out of a phrase
            last_syllable(wav)
        wavs.append(wav)
    gap = pdir / "gap.wav"
    ff(["-f", "lavfi", "-i", f"anullsrc=r=24000:cl=mono", "-t", str(GAP), str(gap)])
    seq = []
    for k, w in enumerate(wavs):
        if k:
            seq.append(gap)
        seq.append(w)
    lst = pdir / "list.txt"
    lst.write_text("".join(f"file '{p.as_posix()}'\n" for p in seq), encoding="utf-8")
    out = out_dir / f"{job['id']}.mp3"
    ff(["-f", "concat", "-safe", "0", "-i", str(lst), "-ar", "24000", "-ac", "1", "-b:a", "48k", str(out)])
    return {"file": out.name, "voices": sorted({l["voice"] for l in job["lines"]}), "seconds": round(duration(out), 2), "pieces": [str(w) for w in wavs]}


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--jobs", default=str(ROOT / "scripts/audio/jobs.json"))
    ap.add_argument("--out-dir", default=str(ROOT / "public/hsk/audio"))
    ap.add_argument("--pieces-dir", default=str(ROOT / ".audio-pieces"))
    ap.add_argument("--report", default=str(ROOT / "scripts/audio/renders.json"))
    ap.add_argument("--workers", type=int, default=4, help="clips asked for at the same time")
    a = ap.parse_args()
    jobs = json.loads(pathlib.Path(a.jobs).read_text(encoding="utf-8"))["jobs"]
    out_dir, pieces_dir, report = pathlib.Path(a.out_dir), pathlib.Path(a.pieces_dir), pathlib.Path(a.report)
    out_dir.mkdir(parents=True, exist_ok=True)
    done = json.loads(report.read_text(encoding="utf-8")) if report.exists() else {}
    gate = asyncio.Semaphore(a.workers)

    async def one(job):
        if not a.all and job["id"] in done and (out_dir / done[job["id"]]["file"]).exists():
            return
        async with gate:
            done[job["id"]] = await render(job, out_dir, pieces_dir)
        report.write_text(json.dumps(done, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"rendered {job['id']} ({done[job['id']]['seconds']} s, {len(job['lines'])} sentences)")

    await asyncio.gather(*(one(j) for j in jobs))
    print(f"{len(done)} clip(s) in {report}")


asyncio.run(main())
