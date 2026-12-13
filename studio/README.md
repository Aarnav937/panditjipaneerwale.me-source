# Low-poly Shorts Studio

Makes 9:16 explainer shorts in the "flat cartoon characters in a low-poly 3D world" style. They come out at 1080×1920, 30 fps, about 50–60 s, with a fast TTS voice, 1–2 word captions and audio mastered to −14 LUFS.

Built on Remotion and three.js. Everything is original: the characters are drawn in code, the music and SFX are synthesised by `scripts/gen_audio.py`, and the font is Poppins under the OFL. **Never commit other people's footage or reference frames.** `ref/` and `*.reference.*` are gitignored for that reason.

## One-time setup

```bash
cd studio
npm i
uv venv .venv --python 3.11 && uv pip install --python .venv edge-tts numpy   # or: python -m venv .venv && .venv/bin/pip install edge-tts numpy
npm run audio            # writes public/music/*.wav and public/sfx/*.wav
```

You also need ffmpeg on PATH.

**Kokoro voice (local, free, Apache-2.0):** run this once if you want it.

```bash
uv pip install --python .venv --index-url https://download.pytorch.org/whl/cpu torch   # CPU build is plenty: ~2.5x realtime
uv pip install --python .venv kokoro soundfile \
  "en_core_web_sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"
# plus espeak-ng (apt install espeak-ng / Windows: the espeak-ng .msi from its GitHub releases)
```

The model (~330 MB) downloads from Hugging Face on first use.

**Windows / Lenovo LOQ (RTX GPU):** the default GL backend is `angle`, which uses the GPU, so leave it alone. On a CPU-only Linux box, set `REMOTION_GL=swangle`. With a Windows venv the python path is `.venv\Scripts\python.exe`, and `scripts/voice.sh` handles that when run from Git Bash. For `npm run audio`, run `.venv\Scripts\python scripts\gen_audio.py` instead.

## Make a video

```bash
npm run make -- thumba-rocket      # voice -> stills contact sheet -> out/thumba-rocket.mp4
```

Or run the steps one at a time:

| Step | Command | Output |
|---|---|---|
| Voice | `npm run voice -- <slug>` | `public/stories/<slug>/vo.wav` and `words.json` (word timings) |
| Check framing | `npm run stills -- <slug> [3,7,12]` | `stills/<slug>/shot-NN.jpg` and `sheet.jpg`. Prefix `STILL_AT=end` to see boards fully drawn |
| Preview live | `npm run studio` | Remotion Studio: set the `slug` prop |
| Final render | `npm run render -- <slug>` | `out/<slug>.mp4` (h264 CRF 18, AAC, loudnorm −14 LUFS / −1.5 dBTP) |

On a CPU-only box, a render takes about 5–6 minutes per video. On the LOQ it should be much faster.

## Voices

Pick an engine per speaker in `story.json → voices`:

```jsonc
"voices": {
  "N": { "engine": "kokoro", "voice": "hm_omega", "speed": 1.3 },   // local Kokoro
  "M": { "voice": "en-IN-NeerjaExpressiveNeural", "rate": "+16%" }  // edge-tts (the default engine)
}
```

- **Kokoro voice ids:** `am_`/`af_` are US male/female (am_michael, am_fenrir, af_heart…), `bm_`/`bf_` are UK (bm_george, bf_emma…), and `hm_`/`hf_` are Hindi voices (hm_omega, hm_psi, hf_alpha, hf_beta). The script always runs Hindi voices through the English pipeline, so they speak English with their own accent.
- **Speed:** tune `speed` until `voice.py` reports about 3.4–3.5 words/s. It applies at most a 1.18× tempo boost on top, and Kokoro's own speed sounds more natural than that boost.
- Audio is cached per line in `.tts-cache/`, so editing one line re-voices only that line.

## How a story works: "the voice is the clock"

Each story lives in `public/stories/<slug>/` and has two hand-written files.

**`script.md`** has one spoken line per row. The key is a speaker from `story.json → voices`:

```
N: In 1963, India carried its first space rocket to the launch pad. On a bicycle.
M: A rocket? On a cycle? Next you'll launch it from a church!
```

**`story.json`** holds the voices, the cast looks, and the shots. Every timing is a **spoken phrase**, never a number of seconds. The engine (`src/engine/cues.js`) finds that phrase in `words.json` and turns it into a frame. If you change the script, the timings follow automatically. If a phrase isn't found, the render fails loudly.

```jsonc
{
  "slug": "thumba-rocket", "title": "…", "music": "cheerful",      // cheerful | wonder | busy | tense
  "voices": { "N": { "voice": "en-IN-PrabhatNeural", "rate": "+22%" } },
  "cast":   { "kalam": { "hair": "side", "outfit": "shirt", "top": "#f5f5f5", "bottom": "#37474f" } },
  "shots": [
    {
      "at": "On a bicycle.",                 // the shot starts when this phrase is spoken
      "world": "coast", "light": "golden",
      "cam": { "from": { "pos": [0.1,1.1,3.6], "target": [0.1,0.95,0] }, "to": { "pos": [0.1,1.1,3.0] }, "ease": "burst" },
      "actors": [
        { "id": "kalam", "pos": [-0.25,-0.15], "face": "grin", "pose": "hold",
          "cues": [ { "at": "bicycle", "sprite": "sparkle" } ] },
        { "id": "bike", "card": "bicycle_rocket", "pos": [0.25,0.15], "scale": 0.85 }
      ],
      "props": [ { "kind": "Palm", "pos": [-2,-3] } ],
      "fx": ["vignette"], "sfx": [ { "at": "roared", "file": "boom" } ]
    }
  ]
}
```

### Vocabulary

- **Worlds:** `coast`, `village`, `city`, `station` (stand actors on the platform: `"y": 0.6`, z ≈ 1.4), `rooftop`, `interior`, `space`, `forest`, `river` (sandbar), `hills`.
- **Lights:** `noon`, `golden`, `dusk`, `night`, `interior`, `space`.
- **Faces:** neutral, smile, grin, angry, shocked, sad, smug, focused, laugh, shout, worried.
- **Poses:** idle, point, raise, cheer, carry, salute, hips, think, shrug, arms_crossed, hold, write.
- **Items in hand:** nosecone, tiffin, milkcan, papad, chalk, book, pad, cards, rollingpin, hammer, sapling, dropper, ballot.
- **Prop cards (flat):** bicycle, bicycle_rocket, bicycle_tiffins, oxcart, flag_india, cow, buffalo, elephant, tiger, lion, snake, evm (voting machine), blackboard (`label` = text), sign (`label`; put it ~1.5 behind the actors so its text clears the captions).
- **3D props:** Palm, Tree, Hut, House, Church, Boat, Rock, Mountain, Rocket (`launchAt`), Launcher, Earth, Moon, Mars, Orbiter, Lander, Stars, Table, Radio, Pew, MilkCan, Tiffin, Train (`speed`), Platform, Factory, Computer, Papads, Crate. Any prop can pop in on a phrase with `growAt`, e.g. trees growing.
- **Sprites:** `!` `?` sparkle zzz sweat heart idea.
- **Actor motion:** `move: { to: [x,z], at: "phrase", frames: 20 }`. To pop in on a phrase, use `showAt: "phrase"`.
- **Camera:** `ease` is `burst` (fast snap then drift, the house style) or `slow`. You can also set `dutch` (degrees of roll) and `shakeAt: "phrase"`.
- **Board bar labels:** `"name: value"` becomes two lines and shrinks to fit.
- **Boards (2D cutaways):** `"board": { "kind": "globe | route | split | grid | bars | title", … }`. For `bars` the cues are `b0` / `b1` / `b2`; for `route` it's `draw`; for `split` it's `right`; for `grid` it's `fill`; for `globe` it's `equator` and `pin`.
- **fx:** speedlines, flash, vignette, lens.
- **Automatic SFX:** a whoosh on burst cuts, and a pop or sparkle on sprites and pop-ins. Explicit `sfx` files: pop, whoosh, thud, sparkle, boom, ding, horn, bell, cheer, tick.

### New-story checklist

1. Pick a **true** story and verify every number and date against 2+ sources. Put the sources in the `# Sources:` line at the top of `script.md`, and mark any dramatised lines there too.
2. Write about 8 beats, 150–190 words: hook (first 2 s) → mock / disbelief → setup → struggle → turn → payoff number → twist → button line.
3. Run `npm run voice -- <slug>` and aim for 3.3–3.5 words/s. The script prints the duration.
4. Write the shots: a new shot every 1.5–2.5 s, with roughly every 4th shot a hold or a board.
5. Run `npm run stills -- <slug>` and open `stills/<slug>/sheet.jpg`. Fix anything cropped, off-frame or empty, then re-render just those shots with `npm run stills -- <slug> 4,9`. Then check the boards with `STILL_AT=end`. A board's cue must be spoken *inside* its shot, and nothing important should sit in the caption band (about y 1240–1380 of 1920).
6. Run `npm run render -- <slug>`, then watch it once with sound.

## Layout

```
src/engine/cues.js     phrase -> word -> frame (shared by the bundle and the node scripts)
src/cast/draw.ts       canvas-drawn characters, prop cards, sprites
src/world/             low-poly kit, 3D props, worlds and light presets
src/scene/             camera rig, billboard cards, actors, 2D boards
src/overlay/           captions (Poppins 800, 1–2 words), fx overlays
src/Short.tsx          per-shot sequencing, VO, ducked music, SFX
scripts/               voice.py (Kokoro / edge-tts), gen_audio.py, stills.mjs, render.mjs
```

## Licences and notes

- **Remotion** is free for individuals and companies of up to 3 people. Bigger teams need a company licence ([remotion.dev/license](https://www.remotion.dev/docs/license/faq)).
- **Kokoro** is Apache-2.0, so commercial use is fine. **edge-tts** uses Microsoft Edge's online read-aloud voices, which are fine for experiments but a grey area for a monetised channel. Prefer Kokoro or a paid API there.
- Behind a TLS-inspecting proxy, `voice.py` uses `SSL_CERT_FILE` if set (or the cloud CA bundle if present).
