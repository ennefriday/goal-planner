# The films

How the launch film and the long film are made. What they say is in `docs/FILMS.md`.

Every picture is a web page that is worked out from the time alone, so it is the same each time. `render.mjs` photographs it frame
by frame. Each frame is made of a few moments, one after the other, which gives real motion blur.

```
src/kit.ts        words, tiles, phones, taps, sounds, the way from one picture to the next
src/photo.ts      the real app: photographs, and pieces cut out of them
src/blocks.ts     the 365 blocks of the landing page, led by the film
src/launch        the scenes of the launch film
src/guide         the chapters of the long film
sound/effects.py  makes every effect out of sums. Nobody else has rights to one
sound/voice.py    gives the recorded voice room to breathe, and the time of every word
```

## Making them

It needs `ffmpeg`, Python with numpy, and Playwright's Chromium.

```bash
cd film && pnpm install --ignore-workspace

# A folder outside the repo, with footage/ (photographs of the app) and vo/ (voice.wav and voice.json)
export ASSETS=/path/to/assets
FILM=$ASSETS/footage pnpm --filter @goalwren/app exec playwright test e2e/film    # takes the photographs, see its first lines

pnpm dev                                                  # http://localhost:5199/?film=launch&shape=wide&play=0
node still.mjs launch wide sheet.png 3.2 12 28.9          # single moments, side by side. PORT=5203 for another server
node render.mjs launch wide out                           # every frame. --quick for a small one
./finish.sh launch wide out $ASSETS/vo/voice.wav          # adds the sound
```

`finish.sh` also leaves the effects, and voice and effects together, as files of their own, for adding music.

The voice and the videos are not in the repo. The voice is from ElevenLabs, and its commercial licence is the owner's.
