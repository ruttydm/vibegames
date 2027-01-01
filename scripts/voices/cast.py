"""
Who speaks in Heavy Starch. Designs a voice per character, and a take of it per mood, on this Mac (Qwen3-TTS, no cloud).

  ~/.local/share/mlx-tts/.venv/bin/python scripts/voices/cast.py [who or who-take …]

Writes scripts/voices/cast/<who>-<take>.mp3 and cast.json. say.py clones every line of the game from these takes, so a
character keeps one voice. Only run this again to recast somebody; then say.py has to speak all their lines again.
"""
import json
import subprocess
import sys
from pathlib import Path

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model

HERE = Path(__file__).parent
OUT = HERE / "cast"
TRIES = 7
DESIGN = "mlx-community/Qwen3-TTS-12Hz-1.7B-VoiceDesign-8bit"
BASE = "mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit"

# who: (voice, the pitch to look for in Hz, {take: (how, what they say)}). The first take sets the voice; the others follow it.
CAST = {
    "kip": ("A grown man of thirty, a scrappy country mechanic, male, raspy chesty mid-pitched voice with an American country twang, loose and lively cartoon acting, clear words.", 150, {
        "bright": ("Excited and daring, grinning, big energy.", "Ha! Did you see that one fly? Straight over the fence and right on the lid. Come on, load another!"),
        "heated": ("Angry and alarmed, shouting across a yard, fast.", "Hey! Watch where you point that thing! You nearly took my good wheel off, you big lump!"),
        "smug": ("Teasing his brother, cheeky, drawn out, with a smirk.", "Oh, sure. You go right ahead and polish it, Mister Tidy. I will be over here, winning."),
        "soft": ("Low, gruff and honest for once, a little sad, a man talking to his brother.", "You know, I still have his old cap. I never told anybody that. I guess I miss the noise."),
    }),
    "russet": ("A pompous man in his forties, male, deep round baritone with a crisp, proper British accent, fussy like an old schoolmaster, theatrical cartoon acting, clear words.", 105, {
        "smug": ("Self-satisfied and lecturing, every word polished.", "Measure twice, and fire once. That is how it is done properly. Do write it down, little brother."),
        "bright": ("Brave and rallying, loud, full of spirit.", "Steady now, together! Keep that boiler singing, and for once in your life, follow my count!"),
        "heated": ("Outraged and shouting, scandalised, fast.", "My wrenches! You absolute brute! I had those in order, by size, and now look at them!"),
        "soft": ("Quiet, moved, trying to hide it.", "Grandpa always set three plates, you know. Even after you had stopped coming. I kept them."),
    }),
    "appraiser": ("A painfully polite male British civil servant, thin nasal voice, soothing like a telephone queue, unhurried, dry cartoon comedy.", 120, {
        "calm": ("Bored, gentle and apologetic, reading from a form.", "Good afternoon. Please remain where you are. Your property will be flattened in the order it was received."),
        "upset": ("Flustered and indignant, voice rising, trying to stay polite.", "Oh! Oh no, please do not touch that! That drawer was alphabetical! This will take me weeks!"),
    }),
    "garnet": ("A woman in her late sixties, low husky smoky voice, retired mechanic, deadpan and unimpressed, American country accent, warm underneath.", 165, {
        "dry": ("Deadpan, slow, one eyebrow up.", "I have been fixing that machine since before you two could walk. And you still hold the wrench upside down."),
    }),
    "grandpa": ("A very old kind man of eighty five, male, creaky warm grandfather voice, slow, with a chuckle in it, American country accent.", 110, {
        "warm": ("Smiling, gentle, speaking to his grandsons.", "Well now, boys. If you are hearing this, then you finally opened the crate together. Took you long enough."),
    }),
    "narrator": ("A warm old western storyteller, male, in his sixties, low gravelly voice, American, wry and unhurried, close to the microphone.", 100, {
        "tale": ("Telling a favourite story by the fire, amused.", "Now, there are quiet valleys in this world, and then there is this one. You will want to cover your ears."),
        "call": ("Calling out a warning like a ringside announcer, urgent and loud, punchy.", "Here it comes, folks! Shields up! Hold on to your hats, and look out below!"),
    }),
}


def sound(result):
    return np.concatenate([np.asarray(r.audio, dtype=np.float32) for r in result])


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


def load(path, sr):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def main():
    todo = sys.argv[1:] or list(CAST)
    OUT.mkdir(exist_ok=True)
    book = json.loads((HERE / "cast.json").read_text()) if (HERE / "cast.json").exists() else {}
    design, ear = load_model(DESIGN), load_model(BASE)
    sr = design.sample_rate
    print_of = lambda a: np.asarray(ear.extract_speaker_embedding(mx.array(a), sr=sr)).ravel()
    unit = lambda a: a / np.linalg.norm(a)
    for name in todo:
        who, _, only = name.partition("-")
        voice, want, takes = CAST[who]
        # Every voice has a lot in common with every other. What counts is what is left without that.
        others = [unit(print_of(load(f, sr))) for f in sorted(OUT.glob("*.mp3")) if not f.name.startswith(who)]
        usual = np.mean(others, axis=0) if others else 0
        like = lambda a, b: float(unit(unit(a) - usual) @ unit(unit(b) - usual))
        own = [print_of(load(OUT / f"{who}-{take}.mp3", sr)) for take in takes if only and take != only]
        first = np.mean([unit(a) for a in own], axis=0) if own else None
        takes = {only: takes[only]} if only else takes
        book[who] = book[who] if only else {}
        for take, (how, text) in takes.items():
            tries = []
            for seed in range(TRIES):
                mx.random.seed(seed * 97 + 11)
                a = sound(design.generate_voice_design(text=text, language="English", instruct=f"{voice} {how}", max_tokens=400, repetition_penalty=1.08))
                long, hz, mark = len(a) / sr, pitch(a, sr), print_of(a)
                # Far too slow or fast means it stumbled.
                pace = long / len(text.split())
                near = like(mark, first) if first is not None else -abs(np.log2(max(hz, 1) / want))
                tries.append((near - (1 if not .2 < pace < .62 else 0), seed, a, mark, hz, long))
            near, seed, a, mark, hz, long = max(tries, key=lambda t: t[0])
            first = mark if first is None else first
            wav = OUT / f"{who}-{take}.wav"
            sf.write(wav, a, sr)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-af", "silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-18:TP=-2", "-ar", str(sr), "-b:a", "112k", wav.with_suffix(".mp3")], check=True)
            wav.unlink()
            book[who][take] = text
            print(f"{who}-{take}: score {near:.2f} seed {seed} {hz:.0f} Hz {long:.1f} s  all " + " ".join(f"{t[0]:.2f}" for t in tries), flush=True)
        (HERE / "cast.json").write_text(json.dumps(book, indent=2, ensure_ascii=False) + "\n")


main()
