# "I had a dream" reel

One photo in, one 1080×1920 / 30 fps / H.264 Instagram reel out (~26 s, silent; add the music in Instagram).

| Time | What happens |
|---|---|
| 0.0 – 4.5 s | macOS terminal: the command gets typed with a human rhythm, Enter, boot lines |
| 4.5 – 5.0 s | the screen switches off like an old CRT (collapses to a white line, then a dot) → **pitch black** |
| 5.5 – 8.5 s | **"I had a dream"** writes itself on in gold script; sparks trail the pen; one light sweep |
| 8.5 – 9.4 s | the words break into sparks that spiral into the centre and light the first bud |
| 9.0 – 13.5 s | **directed bloom**: a hero rose opens petal by petal, then waves of roses, marigolds, dahlias, daisies and blossoms unfurl out to the edges (leaves first, outer petals before inner ones, every ring casts a soft shadow), with pollen rising and out-of-focus petals falling past the lens |
| 14.0 – 15.7 s | the bouquet crystallises into **hearts, stars and horizontal leaves** along a diagonal wind front and blows away |
| 15.7 – 20.1 s | the shapes fly back on curved paths and **build the picture coarse → fine** (big shapes land first); the fine detail shapes on the face/hands sparkle in last |
| 20.1 – 21.9 s | light sweep across the mosaic, it melts into the real photo |
| 21.9 – 25.5 s | the photo, slow push-in, a few hearts and stars floating up |

Everything is drawn in code: no image assets apart from your photo. Fonts are bundled in `fonts/` (Great Vibes and Cormorant Garamond, both SIL OFL).

## Run

```bash
pip install -r requirements.txt        # plus ffmpeg on PATH
python make_reel.py --photo her.jpg --out reel.mp4 --focus 540,760,230,330
```

Useful flags:

| Flag | What it does |
|---|---|
| `--focus X,Y,RX,RY` | ellipse in **original photo pixels** that always gets the finest shapes. Put it over the face + hands. Without it the centre of the frame is used. |
| `--crop-x 0.5` | horizontal centre of the 9:16 crop (0 = left edge, 1 = right edge) |
| `--dream "I had a dream"` | the line written on the black screen |
| `--command "..."` | what gets typed in the terminal |
| `--hook "..."` / `--payoff "..."` | optional captions (during typing / over the final photo). Off by default. |
| `--final oil` | end on the brush-stroke oil painting (`painter.py`) instead of the photo |
| `--stills 9.5,16,20` | save PNG frames at those seconds instead of a video (quick look) |
| `--range 9,14` | render only that part of the timeline |
| `--crf 17` | quality (lower = better, bigger file) |

Render time on a 4-core laptop CPU: about 5 to 8 minutes. The flower bloom and the particle swarm are the slow parts.

## Files

- `make_reel.py`: the director: timeline, terminal, CRT-off, script text, swarm, camera, phone look
- `flowers.py`: procedural flower rigs (rose, marigold, dahlia, daisy, blossom) and the bloom choreography
- `shapes.py`: fast heart / star / leaf renderer (tens of thousands a frame) and the mosaic layout
- `painter.py`: the oil painter, used only with `--final oil`
