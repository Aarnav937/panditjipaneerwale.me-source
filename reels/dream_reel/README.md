# "I had a dream" reel (v3)

One photo in, one **1080×1920 / 30 fps / H.264 + AAC** Instagram reel out (~52 s, with a soundtrack).

| Time | What happens |
|---|---|
| 0 – 9.6 s | A dark code editor: `dream.py` is typed with syntax colours, and the camera follows the line being typed. Each keystroke sparks under a glowing cursor, with real mechanical-keyboard sound. A kitten sits on the terminal bar. |
| 9.6 – 10.7 s | `python3 dream.py`: Enter is pressed, the kitten hops (*meow*) and hearts float up. The terminal prints an ASCII cat `( o.o )` next to the output. |
| 10.7 – 11.9 s | **Glitch**: RGB split, slice tears and block noise, then an old-TV CRT switch-off into **pitch black**. |
| 12.3 – 16.4 s | **Title card**: "I HAD A" in tracked caps (Tenor Sans) resolves out of blur. "*dream*" (Instrument Serif Italic, gold gradient) rises letter by letter, then a sheen sweeps across with star glints and an anamorphic streak. |
| 16.4 – 18.5 s | "dream" burns away left to right into **gold dust** that rides a curl-noise wind and spirals into the centre. |
| 16.9 – 24.4 s | **Ring-mandala bloom**: a hero rose, then rings of marigolds, dahlias, roses and daisies. God rays and a slowly rotating light burst shine from the centre. Butterflies fly out of the middle, petals fall, star glints twinkle, and bokeh and light leaks drift in front of the lens. |
| 24.4 s | **Shockwave**: a refracting ring rolls outward with a flash, an RGB fringe and a boom. Wherever it passes, the mandala shatters into ~2,600 big glossy **hearts, stars and kawaii cat heads**. |
| 24.4 – 26.8 s | A galaxy swirl with motion trails and swirl streaks. |
| 26.8 – 30.4 s | The particles pour into a **giant heart-eyed kawaii cat face**. It breathes, then **winks** (*mew*). |
| 30.4 – 33.7 s | It morphs into a **sitting cat whose tail is a heart**. The heart **beats twice**, with a lub-dub sound, a flash and a ripple. |
| 33.7 – 39.0 s | Everything flies on curved paths into **her portrait mosaic**, biggest shapes first, then a light sweep. |
| 39.7 – 41.2 s | The mosaic melts into the real photo. |
| 41.2 – 52.0 s | **Finale**: a slow push-in on her photo with soft god rays and glints twinkling on her bangles. Petals fall in two depth layers, hearts and cat heads float up the sides, and butterflies pass. A **kitten waddles in leaving pink heart-paw prints**, stops, then hops and winks while hearts pop. Fade to black, so the reel loops cleanly. |

## Run

```bash
pip install -r requirements.txt        # plus ffmpeg on PATH
python make_reel.py --photo her.jpg --out reel.mp4 --focus 540,760,230,330 --jobs 4
```

| Flag | What it does |
|---|---|
| `--focus X,Y,RX,RY` | Ellipse in **original photo pixels** that always gets the finest shapes (face and hands). |
| `--crop-x 0.5` | Horizontal centre of the 9:16 crop. |
| `--shapes heart:0.4,star:0.25,cat:0.35` | Particle mix (`heart` / `star` / `cat` / `leaf` / `fish`). |
| `--payoff "..."` | Optional caption over the final photo (Instrument Serif). Off by default. |
| `--jobs 4` | Parallel render workers. Segments are rendered separately, then joined losslessly. |
| `--no-audio` | Skip the soundtrack. |
| `--stills 9.5,16,30` | Save PNG frames at those seconds instead of a video. |
| `--range 24,40` | Render only that part of the timeline. |
| `--crf 18` | Quality: lower is better and bigger. |

Render time on a 4-core CPU with `--jobs 4` is about 15 minutes.

## Files

- `make_reel.py`: the director. It holds the timeline, editor, glitch and CRT, the scenes, the post stack and the parallel render. `make_reel_v2.py` is the previous version.
- `title.py`: the title card, with per-letter blur-in, sheen, glints and gold dust.
- `flowers.py`: the procedural flower rigs and the ring-mandala choreography.
- `swarm3.py`: the shatter, vortex, cat face, love cat and portrait. It covers formation sampling (edge-weighted, size from distance to edges), angle-sorted matching and a morph chain.
- `shapes.py`: the shaded vector hearts, stars and **kawaii cat heads**, and the coarse-to-fine mosaic layout.
- `critters.py`: butterflies, petals, heart-paw trails, the walking kitten and the floaters.
- `fx.py`: the post effects. It holds bloom, anamorphic streaks, chromatic aberration, glitch, god rays, shockwave, light leaks, bokeh, lens flare, CC0 texture stamps and curl noise.
- `soundtrack.py`: CC0 music plus sound design synced to the timeline, with music ducking.
- `painter.py`: the oil painter (v2 `--final oil`).

All third-party assets are CC0 or OFL from independent creators. See [`assets/CREDITS.md`](assets/CREDITS.md).
