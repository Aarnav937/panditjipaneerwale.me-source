# "I had a dream" reel

One photo in, one 1080×1920 / 30 fps / H.264 Instagram reel out (~39 s, silent; add the music in Instagram).

| Time | What happens |
|---|---|
| 0.0 – 9.1 s | a code editor: `dream.py` gets written with syntax colours (the camera follows the line being typed), then `python3 dream.py` runs in the terminal pane |
| 10.5 – 11.0 s | the screen switches off like an old CRT → **pitch black** |
| 11.5 – 14.9 s | **"I had a dream"** writes itself on in gold script; sparks trail the pen |
| 14.9 – 15.9 s | the words break into sparks that spiral into the centre and light the first bud |
| 15.5 – 22.4 s | **ring mandala bloom**: hero rose, then ring 1 (marigolds), ring 2 (dahlias), ring 3 (roses), ring 4 (daisies)... each ring sweeps open around the circle, blossoms bead the gaps, rings turn in alternating directions. Saturated colours, bright centres |
| 23.3 – 26.7 s | the mandala breaks into **big** glossy hearts, bevelled 3D stars and horizontal fish silhouettes (30–220 px) along a slow wind front |
| 26.7 – 33.0 s | they drift back on long curved paths and build the picture, biggest shapes first |
| 33.0 – 35.4 s | light sweep across the mosaic, it melts into the real photo |
| 35.4 – 39.4 s | the photo, slow push-in, a few hearts, stars and fish floating up |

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
| `--command "..."` | what gets run in the terminal pane |
| `--shapes heart:0.4,star:0.3,fish:0.3` | shape mix (heart / star / fish / leaf) |
| `--payoff "..."` | optional caption over the final photo. Off by default. |
| `--final oil` | end on the brush-stroke oil painting (`painter.py`) instead of the photo |
| `--stills 9.5,16,20` | save PNG frames at those seconds instead of a video (quick look) |
| `--range 9,14` | render only that part of the timeline |
| `--crf 17` | quality (lower = better, bigger file) |

Render time on a 4-core laptop CPU: about 7 to 10 minutes.

## Files

- `make_reel.py`: the director: timeline, code editor, CRT-off, script text, swarm, camera, phone look
- `flowers.py`: procedural flower rigs (rose, marigold, dahlia, daisy, blossom) and the ring-mandala choreography
- `shapes.py`: big shaded hearts / stars / fish silhouettes / leaves and the coarse-to-fine mosaic layout
- `painter.py`: the oil painter, used only with `--final oil`
