"""Gives the voice room to breathe: longer pauses at chosen places, the same loudness as other films, and the new time of
every word. Needs ffmpeg and numpy.   python3 voice.py <raw.wav, 48 kHz mono> <words.json> <out.wav> <out.json>"""
import json, subprocess, sys, wave
import numpy as np

RATE = 48000
START = 0.6
TAIL = 4.4
# (a moment inside a pause of the recording, how much longer that pause gets)
PAUSES = [(3.68, .35), (5.85, .12), (8.1, .55), (10.75, .3), (11.9, .95), (13.5, .55), (16.9, .6), (17.85, .25),
          (20.5, .4), (25.25, 1.25), (26.38, .25), (27.5, .28), (28.8, .22), (30.5, .5), (32.42, .25), (33.6, .75),
          (34.33, .3), (35.6, .4), (36.75, .22), (37.64, .22), (39.5, .75), (40.58, .3)]

raw_file, words_file, out_wav, out_json = sys.argv[1:]
with wave.open(raw_file) as f:
    raw = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768

parts, last = [np.zeros(int(START * RATE), np.float32)], 0
for at, more in PAUSES:
    cut = int(at * RATE)
    # The quietest moment close by, so that nothing clicks.
    near = np.abs(raw[cut - 4800:cut + 4800])
    cut += int(np.convolve(near, np.ones(480), 'same').argmin()) - 4800
    piece = raw[last:cut].copy()
    fade = np.linspace(1, 0, 240, dtype=np.float32)
    piece[-240:] *= fade
    if last: piece[:240] *= fade[::-1]
    parts += [piece, np.zeros(int(more * RATE), np.float32)]
    last = cut
rest = raw[last:].copy(); rest[:240] *= np.linspace(0, 1, 240, dtype=np.float32)
parts += [rest, np.zeros(int(TAIL * RATE), np.float32)]
voice = np.concatenate(parts)

new_time = lambda t: round(START + t + sum(more for at, more in PAUSES if t > at), 3)
words = [{'text': w['text'], 'start': new_time(w['start']), 'end': new_time(w['end'] - .02)}
         for w in json.load(open(words_file)) if not w['text'].startswith('[')]
json.dump({'duration': round(len(voice) / RATE, 3), 'words': words}, open(out_json, 'w'), indent=0)

with wave.open(out_wav + '.tmp', 'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(RATE)
    f.writeframes((voice * 32767).astype(np.int16).tobytes())
# A little less rumble, a little more presence, and even loudness.
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'wav', '-i', out_wav + '.tmp', '-af',
                'highpass=f=75,equalizer=f=3200:t=q:w=1:g=1.5,acompressor=threshold=-20dB:ratio=2.2:attack=8:release=140:makeup=3dB,'
                'volume=2.6dB,alimiter=limit=0.84:level=false', '-ar', str(RATE), out_wav], check=True)
subprocess.run(['rm', out_wav + '.tmp'])
print(len(voice) / RATE, 'seconds,', len(words), 'words')
