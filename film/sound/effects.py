"""Makes every sound of the films out of sums, so nobody else has rights to one. Each life area has its own note, all from one
scale, so a day that fills up is a small melody.   python3 effects.py <cues.json> <seconds> <out.wav>"""
import json, sys, wave
import numpy as np

RATE = 48000
rng = np.random.default_rng(7)
hz = lambda note: 440 * 2 ** ((note - 69) / 12)
times = lambda seconds: np.arange(int(seconds * RATE)) / RATE
decay = lambda t, long: np.exp(-t / long)


def soft(x, start=.002, end=.01):
    a, b = int(start * RATE), int(end * RATE)
    a, b = min(a, len(x) // 2), min(b, len(x) // 2)  # A very short sound has short edges.
    x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
    return x


def band(noise, low, high):
    """Only what is between two pitches, with soft edges."""
    f = np.fft.rfftfreq(len(noise), 1 / RATE)
    f[0] = 1
    shape = 1 / (1 + (low / f) ** 4) / (1 + (f / high) ** 4)
    return np.fft.irfft(np.fft.rfft(noise) * shape, len(noise))


def pop(note=69, **_):
    t = times(.7); f = hz(note)
    x = np.sin(2 * np.pi * f * t) * decay(t, .16) + .28 * np.sin(2 * np.pi * f * 3.93 * t) * decay(t, .035)
    x += .12 * np.sin(2 * np.pi * f * 2 * t) * decay(t, .09) + .05 * band(rng.standard_normal(len(t)), 1500, 6000) * decay(t, .006)
    return soft(x) * .5


def tick(note=64, **_):
    t = times(.16); f = hz(note + 12)
    return soft(np.sin(2 * np.pi * f * t) * decay(t, .024) + .3 * np.sin(2 * np.pi * f * 2.7 * t) * decay(t, .01)) * .26


def tap(**_):
    t = times(.14)
    f = 210 * np.exp(-t * 14) + 90
    x = np.sin(2 * np.pi * np.cumsum(f) / RATE) * decay(t, .026)
    return soft(x + .22 * band(rng.standard_normal(len(t)), 900, 4200) * decay(t, .005)) * .42


def thud(**_):
    t = times(.6)
    f = 64 * np.exp(-t * 9) + 46
    x = np.sin(2 * np.pi * np.cumsum(f) / RATE) * decay(t, .15)
    return soft(x + .14 * band(rng.standard_normal(len(t)), 120, 700) * decay(t, .03), .003, .05) * .72


def moving(long, low, top, end, power):
    """Air that moves past: its pitch goes up and comes down again."""
    n = int(long * RATE); out = np.zeros(n); size = 4096
    noise = rng.standard_normal(n + size * 2); window = np.hanning(size)
    for i in range(0, n, size // 2):
        p = i / n
        centre = low * (top / low) ** np.sin(np.pi * min(1, p * 1.15) / 2) if p < .62 else top * (end / top) ** ((p - .62) / .38)
        piece = band(noise[i:i + size], centre * .6, centre * 1.5) * window
        room = min(size, n - i); out[i:i + room] += piece[:room]
    p = np.arange(n) / n
    return soft(out * np.sin(np.pi * p ** .8) ** power, .01, .03)


whoosh = lambda long=.8, **_: moving(long, 260, 1900, 420, 1.6) * .34
sweep = lambda long=1.2, **_: moving(long, 700, 3400, 1500, 1.3) * .13


def shine(**_):
    t = times(1.9); x = np.zeros(len(t))
    for i, note in enumerate((79, 84, 88, 91)):
        late = int(i * .055 * RATE); s = t[:len(t) - late]
        x[late:] += (np.sin(2 * np.pi * hz(note) * s) + .25 * np.sin(2 * np.pi * hz(note) * 2.01 * s) * decay(s, .12)) * decay(s, .42)
    return soft(x, .003, .1) * .1


def rise(long=1.2, **_):
    out = np.zeros(int((long + .7) * RATE)); notes = (57, 60, 62, 64, 67, 69, 72, 74, 76, 79)
    for i, note in enumerate(notes):
        a = int(long * (i / len(notes)) ** .9 * RATE); s = pop(note) * (.4 + .06 * i)
        out[a:a + len(s)] += s[:len(out) - a]
    return out * .4


def type_(**_):
    t = times(.05)
    return soft(band(rng.standard_normal(len(t)), 1600, 5200) * decay(t, .006), .001, .01) * .16


SOUNDS = dict(pop=pop, tick=tick, tap=tap, thud=thud, whoosh=whoosh, sweep=sweep, shine=shine, rise=rise, type=type_)


def room(x):
    """A small, warm room around everything."""
    t = times(1.0)
    tail = [band(rng.standard_normal(len(t)), 250, 5200) * decay(t, .22) for _ in 'lr']
    n = x.shape[1] + len(t); m = 1 << int(np.ceil(np.log2(n)))
    wet = np.stack([np.fft.irfft(np.fft.rfft(side, m) * np.fft.rfft(tl / np.sqrt((tl ** 2).sum()), m), m)[:x.shape[1]]
                    for side, tl in zip(x, tail)])
    return x + .2 * wet


def make(cues, seconds):
    out = np.zeros((2, int(seconds * RATE) + RATE * 3), np.float64)
    for cue in cues:
        options = {k: cue[k] for k in ('note', 'long') if cue.get(k) is not None}
        s = SOUNDS[cue['sound']](**options) * cue.get('gain', 1)
        a = max(0, int(cue['at'] * RATE)); pan = max(-1, min(1, cue.get('pan', 0) * .7))
        left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        room_left = min(len(s), out.shape[1] - a)
        out[0, a:a + room_left] += s[:room_left] * left; out[1, a:a + room_left] += s[:room_left] * right
    out = room(out)[:, :int(seconds * RATE)]
    return np.tanh(out * 1.1) * .8


if __name__ == '__main__':
    cues_file, seconds, out_file = sys.argv[1:]
    sound = make(json.load(open(cues_file)), float(seconds))
    with wave.open(out_file, 'wb') as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(RATE)
        f.writeframes((sound.T * 32767).astype(np.int16).tobytes())
    print(out_file, round(20 * np.log10(np.abs(sound).max()), 1), 'dB at its loudest')
