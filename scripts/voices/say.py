"""Clones the lines that say.ts sends from the takes in cast/. Every recording is listened back to, and spoken again when words are wrong."""
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import mlx.core as mx
import soundfile as sf
from mlx_audio.tts.utils import load_model
from voices import plain, trim, whole, wrong

HERE = Path(__file__).parent
BASE = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit"
ROUNDS = 5
BROTHER = {"happy": "bright", "brave": "bright", "angry": "heated", "shock": "heated", "scared": "heated", "smug": "smug", "sad": "soft", "sleepy": "soft"}
TAKES = {
    "kip": BROTHER, "russet": BROTHER,
    "appraiser": {m: "upset" if m in ("shock", "angry", "scared") else "calm" for m in BROTHER},
    "narrator": {m: "call" if m == "brave" else "tale" for m in BROTHER},
}
# The Appraiser speaks through a brass horn, and Grandpa from an old tape.
SOUND = {
    "appraiser": "highpass=f=320,lowpass=f=3600,equalizer=f=1250:t=q:w=1.2:g=6,aecho=.8:.5:18|31:.3|.2",
    "grandpa": "highpass=f=180,lowpass=f=4200,vibrato=f=5:d=.06,equalizer=f=900:t=q:w=1:g=3",
}
EAR = r"""
import json, sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
ear = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=8)
for row in sys.stdin:
    a, sr = sf.read(row.strip(), dtype="float32")
    a = np.pad(resample_poly(a, 2, 3).astype(np.float32), (4000, 4000))
    parts, _ = ear.transcribe(a, beam_size=1, temperature=0, language="en", without_timestamps=True, condition_on_previous_text=False)
    print(json.dumps(" ".join(p.text for p in parts)), flush=True)
"""
def main():
    jobs, book = json.load(sys.stdin), json.loads((HERE / "cast.json").read_text())
    model = load_model(BASE)
    sr = model.sample_rate
    ear = subprocess.Popen([sys.argv[1], "-c", EAR], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    tmp = Path(tempfile.mkdtemp(prefix="voices-"))
    refs, bad = {}, 0
    for who, takes in book.items():
        for take in takes:
            wav = tmp / f"{who}-{take}.wav"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", HERE / "cast" / f"{who}-{take}.mp3", "-ar", str(sr), "-ac", "1", wav], check=True)
            refs[who, take] = str(wav), takes[take]
    for n, job in enumerate(jobs, 1):
        who, text = job["who"], job["text"]
        take = TAKES[who][job["mood"]] if who in TAKES else next(iter(book[who]))
        audio, words = refs[who, take]
        best = None
        for turn in range(ROUNDS):
            mx.random.seed(n * 31 + turn * 7)
            began = time.time()
            got = model.generate(text=text.replace("’", "'"), ref_audio=audio, ref_text=words, lang_code="english", max_tokens=30 + len(text) * 2, repetition_penalty=1.08)
            a = trim(whole(got), sr)
            wav = tmp / "line.wav"
            sf.write(wav, a, sr)
            ear.stdin.write(f"{wav}\n")
            ear.stdin.flush()
            spoke = time.time()
            heard = json.loads(ear.stdout.readline())
            if "--times" in sys.argv:
                print(f"  spoke {spoke - began:.1f} s, listened {time.time() - spoke:.1f} s: {heard}", flush=True)
            # Ordinary speech has some 14 letters a second. A take that drags has a pause or a groan in it.
            long, usual = len(a) / sr, len(plain(text)) / 14 + .35
            off = wrong(heard, text) + max(0, long / usual - 1.7) * .5 + max(0, .5 - long / usual)
            if best is None or off < best[0]:
                best = off, a, heard
            if off < .04:
                break
        off, a, heard = best
        sf.write(tmp / "best.wav", a, sr)
        sound = [SOUND[who]] if who in SOUND else []
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp / "best.wav", "-af", ",".join([*sound, "alimiter=limit=.89:level=0"]), "-ac", "1", "-ar", str(sr), "-b:a", "56k", job["out"]], check=True)
        bad += off > .15
        print(f"{n}/{len(jobs)} {'CHECK ' if off > .15 else ''}{off:.2f} x{turn + 1} {len(a) / sr:.1f} s {who}-{take}: {text}" + (f"  heard: {heard.strip()}" if off > .04 else ""), flush=True)
    ear.stdin.close()
    print(f"done, {bad} to check by ear")


main()
