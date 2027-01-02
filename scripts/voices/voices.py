"""
Voices for the characters of a game, film or app, made on this Mac. No cloud, no keys.

  P=~/.local/share/mlx-tts/.venv/bin/python
  $P voices.py cast  voices.json [who or who-take ...]                       design the voices, or recast somebody
  $P voices.py say   voices.json lines.json OUT [--who a,b] [--again]        speak every line that is new or changed
  $P voices.py check voices.json OUT                                         which recordings sound like somebody else?

voices.json holds the characters, lines.json is [{"who", "text", "mood"?}]. The takes land in cast/ next to voices.json: keep them
in git, they are the voices. OUT gets one mp3 per line and manifest.json: {"who: text": {"file", "seconds"}}.
"""
import argparse
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model

DESIGN = "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit"
CLONE = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit"
# Attempts to design a take, to get a line right, and how many right ones to choose from
TRIES, ROUNDS, TAKES = 9, 6, 3
EAR_PYTHON = Path.home() / ".local/share/pocket-tts/.venv/bin/python"
EAR = r"""
import json, sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
ear = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=8)
for row in sys.stdin:
    a, sr = sf.read(row.strip(), dtype="float32")
    a = np.pad(resample_poly(a, 16000, sr).astype(np.float32), (4000, 4000))
    parts, _ = ear.transcribe(a, beam_size=1, temperature=0, language="en", without_timestamps=True, condition_on_previous_text=False)
    print(json.dumps(" ".join(p.text for p in parts)), flush=True)
"""


# ---------------------------------------------------------------- sound
def whole(result):
    return np.concatenate([np.asarray(r.audio, dtype=np.float32) for r in result])


def load(path, sr):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def save(a, sr, path, effects, rate):
    with tempfile.NamedTemporaryFile(suffix=".wav") as wav:
        sf.write(wav.name, a, sr)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav.name, "-af", ",".join(effects), "-ac", "1", "-ar", str(sr), "-b:a", rate, path], check=True)


def pitch(a, sr):
    """The usual pitch of a voice, in Hz"""
    found, n = [], int(sr * .04)
    for i in range(0, len(a) - n, n):
        w = a[i:i + n] * np.hanning(n)
        if np.sqrt((w ** 2).mean()) < .02:
            continue
        c = np.correlate(w, w, "full")[n - 1:]
        lo, hi = int(sr / 400), int(sr / 60)
        k = lo + int(np.argmax(c[lo:hi]))
        if c[k] > .45 * c[0]:
            found.append(sr / k)
    return float(np.median(found)) if found else 0


def melody(a, sr):
    """How much a voice goes up and down, in semitones. Flat speech sounds like a robot; lively speech has 8 or more."""
    found, n, hop = [], int(sr * .04), int(sr * .01)
    shape = np.hanning(n)
    own = np.fft.irfft(np.abs(np.fft.rfft(shape, 2 * n)) ** 2)[:n]
    lo, hi = int(sr / 450), int(sr / 65)
    for i in range(0, len(a) - n, hop):
        w = a[i:i + n] * shape
        if np.sqrt((w ** 2).mean()) < .012:
            continue
        c = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * n)) ** 2)[:n] / np.maximum(own, 1e-3 * own[0])
        k = lo + int(np.argmax(c[lo:hi]))
        if c[k] > .5 * c[0]:
            found.append(sr / k)
    if len(found) < 8:
        return 0
    steps = 12 * np.log2(np.array(found) / np.median(found))
    return float(np.ptp(np.percentile(steps[np.abs(steps) < 11], [10, 90])))


def trim(a, sr):
    """Cuts the silence off both ends, and makes every line equally loud."""
    n = int(sr * .01)
    loud = np.sqrt(np.convolve(a ** 2, np.ones(n) / n, "same"))
    top = np.percentile(loud, 95)
    on = np.flatnonzero(loud > top * .035)
    a = a[max(0, on[0] - int(sr * .03)):on[-1] + int(sr * .09)].copy()
    voiced = np.sqrt(np.convolve(a ** 2, np.ones(n) / n, "same"))
    a *= .13 / max(1e-4, np.sqrt((a[voiced > top * .2] ** 2).mean()))
    edge = int(sr * .012)
    a[:edge] *= np.linspace(0, 1, edge)
    a[-edge * 4:] *= np.linspace(1, 0, edge * 4)
    return a


unit = lambda a: a / np.linalg.norm(a, axis=-1, keepdims=True)


# ---------------------------------------------------------------- words
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split()


def spelled(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (ONES[n % 10] if n % 10 else "")
    if n < 1000:
        return ONES[n // 100] + "hundred" + (spelled(n % 100) if n % 100 else "")
    return spelled(n // 1000) + "thousand" + (spelled(n % 1000) if n % 1000 else "") if n < 1000000 else str(n)


def plain(text):
    """Letters only, so that '200' and 'two hundred' are the same words"""
    text = re.sub(r"(?<=\d),(?=\d{3})", "", re.sub(r"[’']", "", text.lower())).replace("mr.", "mister").replace("mrs.", "missus").replace("dr.", "doctor")
    return "".join(re.findall(r"[a-z]", re.sub(r"\d+", lambda m: spelled(int(m[0])), text))).replace("hundredand", "hundred")


def wrong(said, meant):
    """The part of the letters that is off: small for a spelling, big for a missing word"""
    a, b = plain(said), plain(meant)
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1] / max(1, len(b))


# ---------------------------------------------------------------- the three jobs
def cast(book, home, names):
    out = home / "cast"
    out.mkdir(exist_ok=True)
    said = json.loads((out / "takes.json").read_text()) if (out / "takes.json").exists() else {}
    design, ear = load_model(DESIGN), load_model(CLONE)
    sr = design.sample_rate
    mark_of = lambda a: np.asarray(ear.extract_speaker_embedding(mx.array(a), sr=sr)).ravel()
    for name in names or list(book):
        # A name may have a dash in it, so look for a character first.
        who, only = (name, "") if name in book else name.rsplit("-", 1)
        one = book[who]
        # Every voice has a lot in common with every other. What counts is what is left without that.
        others = [unit(mark_of(load(out / f"{key}.mp3", sr))) for key in said if key.rsplit("-", 1)[0] != who]
        usual = np.mean(others, axis=0) if others else 0
        like = lambda a, b: float(unit(unit(a) - usual) @ unit(unit(b) - usual))
        own = [unit(mark_of(load(out / f"{who}-{take}.mp3", sr))) for take in one["takes"] if only and take != only and f"{who}-{take}" in said]
        first = np.mean(own, axis=0) if own else None
        for take, (how, text) in ({only: one["takes"][only]} if only else one["takes"]).items():
            tries = []
            for seed in range(TRIES):
                mx.random.seed(seed * 97 + 11)
                a = whole(design.generate_voice_design(text=text, language="English", instruct=f"{one['voice']} {how}", max_tokens=400, repetition_penalty=1.08))
                hz, mark, pace = pitch(a, sr), mark_of(a), len(a) / sr / len(text.split())
                # The first take is chosen by pitch and sets the voice; the others must sound like it. Far too slow or fast means it stumbled.
                near = like(mark, first) if first is not None else -abs(np.log2(max(hz, 1) / one["pitch"]))
                near += min(melody(a, sr), 13) * .04
                # Moods move a voice up or down a little. More than that, and it is somebody else.
                near -= max(0, abs(np.log2(max(hz, 1) / one["pitch"])) - .45) * 1.5
                tries.append((near - (1 if not .2 < pace < .62 else 0), a, mark, hz))
            near, a, mark, hz = max(tries, key=lambda t: t[0])
            first = mark if first is None else first
            save(a, sr, out / f"{who}-{take}.mp3", ["silenceremove=start_periods=1:start_threshold=-45dB", "loudnorm=I=-18:TP=-2"], "112k")
            said[f"{who}-{take}"] = text
            (out / "takes.json").write_text(json.dumps(said, indent=2, ensure_ascii=False) + "\n")
            print(f"{who}-{take}: {hz:.0f} Hz, {len(a) / sr:.1f} s, score {near:.2f} of " + " ".join(f"{t[0]:.2f}" for t in tries), flush=True)


def say(book, home, lines, out, who, again):
    said = json.loads((home / "cast/takes.json").read_text())
    out.mkdir(parents=True, exist_ok=True)
    old = json.loads((out / "manifest.json").read_text()) if (out / "manifest.json").exists() else {}
    jobs = {}
    for line in lines:
        one, take = book[line["who"]], None
        take = one.get("moods", {}).get(line.get("mood"), next(iter(one["takes"])))
        sample, effect = home / "cast" / f"{line['who']}-{take}.mp3", one.get("effect", "")
        # New words, a recast voice or another effect give a new name. So nothing goes stale, and a browser may keep a file forever.
        name = hashlib.sha1(b"|".join([line["text"].encode(), sample.read_bytes(), effect.encode()])).hexdigest()[:10]
        key = f"{line['who']}: {line['text']}"
        if jobs.setdefault(key, (line, take, sample, effect, f"{line['who']}-{name}.mp3"))[1] != take:
            raise SystemExit(f"Two moods for the same words: {key}")
    todo = [job for job in jobs.values() if (not who or job[0]["who"] in who) and (again or not (out / job[4]).exists())]
    print(f"{len(jobs)} lines, {len(todo)} to speak", flush=True)
    model, bad = None, 0
    if todo:
        model = load_model(CLONE)
        sr = model.sample_rate
        ear = subprocess.Popen([EAR_PYTHON, "-c", EAR], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        tmp = Path(tempfile.mkdtemp(prefix="voices-"))
        for n, (line, take, sample, effect, name) in enumerate(todo, 1):
            text, best, good, ref = line["text"], None, 0, tmp / f"{line['who']}-{take}.wav"
            if not ref.exists():
                sf.write(ref, load(sample, sr), sr)
            for turn in range(ROUNDS):
                mx.random.seed(n * 31 + turn * 7)
                # The cap matters: without it a take that loses its way goes on for minutes.
                a = trim(whole(model.generate(text=text.replace("’", "'"), ref_audio=str(ref), ref_text=said[f"{line['who']}-{take}"], lang_code="english", max_tokens=30 + len(text) * 2, repetition_penalty=1.08)), sr)
                sf.write(tmp / "line.wav", a, sr)
                print(tmp / "line.wav", file=ear.stdin, flush=True)
                heard = json.loads(ear.stdout.readline())
                # Ordinary speech has some 14 letters a second. A take that drags has a pause or a groan in it.
                long, usual = len(a) / sr, len(plain(text)) / 14 + .35
                off = wrong(heard, text) + max(0, long / usual - 1.7) * .5 + max(0, .5 - long / usual)
                good, tune = good + (off < .04), melody(a, sr)
                # Right words first. Of the attempts that have them, the liveliest.
                rank = (off >= .04) * (1 + off) - min(tune, 12) * .01
                if best is None or rank < best[0]:
                    best = rank, off, tune, a, heard
                if good == TAKES:
                    break
            _, off, tune, a, heard = best
            save(a, sr, out / name, [*([effect] if effect else []), "alimiter=limit=.89:level=0"], "56k")
            bad += off > .15
            print(f"{n}/{len(todo)} {'CHECK ' if off > .15 else ''}{off:.2f} x{turn + 1} {len(a) / sr:.1f} s, {tune:.0f} semitones, {line['who']}-{take}: {text}" + (f"  heard: {heard.strip()}" if off > .04 else ""), flush=True)
        ear.stdin.close()
    made = {}
    for key, job in jobs.items():
        if (out / job[4]).exists():
            long = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out / job[4]], capture_output=True, text=True, check=True).stdout
            made[key] = {"file": job[4], "seconds": round(float(long), 3)}
    # Only ever removes what an earlier run of this script wrote.
    for file in {row["file"] for row in old.values()} - {row["file"] for row in made.values()}:
        (out / file).unlink(missing_ok=True)
    (out / "manifest.json").write_text(json.dumps(made, indent=2, ensure_ascii=False) + "\n")
    print(f"done: {len(made)} of {len(jobs)} recorded, {bad} to check by ear")
    return model


def check(out, model=None):
    """Does every recording sound most like its own character?"""
    rows = json.loads((out / "manifest.json").read_text())
    who = np.array([key.split(": ", 1)[0] for key in rows])
    names = sorted(set(who))
    if len(names) < 2:
        return print("One character: nothing to compare with")
    model = model or load_model(CLONE)
    sr = model.sample_rate
    marks = unit(np.stack([np.asarray(model.extract_speaker_embedding(mx.array(load(out / row["file"], sr)), sr=sr)).ravel() for row in rows.values()]))
    marks = unit(marks - np.mean([marks[who == n].mean(0) for n in names], axis=0))
    own = unit(np.stack([marks[who == n].mean(0) for n in names]))
    best = np.array(names)[(marks @ own.T).argmax(1)]
    for n in names:
        print(f"{n}: {(best[who == n] == n).sum()} of {(who == n).sum()} sound most like {n}")
    for key, b in zip(rows, best):
        if b != key.split(": ", 1)[0]:
            print(f"  CHECK sounds like {b}: {key}")


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    jobs = args.add_subparsers(dest="job", required=True)
    a = jobs.add_parser("cast")
    a.add_argument("voices", type=Path)
    a.add_argument("names", nargs="*")
    a = jobs.add_parser("say")
    a.add_argument("voices", type=Path)
    a.add_argument("lines", type=Path)
    a.add_argument("out", type=Path)
    a.add_argument("--who", default="")
    a.add_argument("--again", action="store_true")
    a = jobs.add_parser("check")
    a.add_argument("voices", type=Path)
    a.add_argument("out", type=Path)
    got = args.parse_args()
    book, home = json.loads(got.voices.read_text()), got.voices.resolve().parent
    if got.job == "cast":
        cast(book, home, got.names)
    elif got.job == "say":
        check(got.out, say(book, home, json.loads(got.lines.read_text()), got.out, [w for w in got.who.split(",") if w], got.again))
    else:
        check(got.out)


if __name__ == "__main__":
    main()
