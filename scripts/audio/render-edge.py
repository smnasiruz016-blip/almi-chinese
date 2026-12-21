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
ALLOWED = {"zh-CN-XiaoxiaoNeural", "zh-CN-XiaoyiNeural", "zh-CN-YunxiNeural", "zh-CN-YunjianNeural", "zh-CN-YunyangNeural"}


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


async def synth(text, voice, path):
    last = None
    for _ in range(20):
        try:
            await asyncio.wait_for(edge_tts.Communicate(text, voice).save(str(path)), timeout=60)
            if path.stat().st_size > 0:
                return
        except Exception as e:  # edge-tts drops connections now and then; short retries get through
            last = e
        await asyncio.sleep(1.5)
    raise SystemExit(f"edge-tts failed for {voice}: {last}")


async def render(job, out_dir, pieces_dir):
    pdir = pieces_dir / job["id"]
    pdir.mkdir(parents=True, exist_ok=True)
    wavs = []
    for k, line in enumerate(job["lines"]):
        if line["voice"] not in ALLOWED:
            raise SystemExit(f"{job['id']}: voice {line['voice']} is not one of the free zh-CN voices")
        mp3 = pdir / f"{k:02d}.mp3"
        await synth(line["zh"], line["voice"], mp3)
        wav = pdir / f"{k:02d}.wav"
        ff(["-i", str(mp3), "-ar", "24000", "-ac", "1", "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse", str(wav)])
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
    a = ap.parse_args()
    jobs = json.loads(pathlib.Path(a.jobs).read_text(encoding="utf-8"))["jobs"]
    out_dir, pieces_dir, report = pathlib.Path(a.out_dir), pathlib.Path(a.pieces_dir), pathlib.Path(a.report)
    out_dir.mkdir(parents=True, exist_ok=True)
    done = json.loads(report.read_text(encoding="utf-8")) if report.exists() else {}
    for job in jobs:
        if not a.all and job["id"] in done and (out_dir / done[job["id"]]["file"]).exists():
            continue
        done[job["id"]] = await render(job, out_dir, pieces_dir)
        report.write_text(json.dumps(done, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"rendered {job['id']} ({done[job['id']]['seconds']} s, {len(job['lines'])} sentences)")
    print(f"{len(done)} clip(s) in {report}")


asyncio.run(main())
