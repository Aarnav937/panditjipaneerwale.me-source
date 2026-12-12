# CLAUDE-CODE-PROMPT.md: paste this into Claude Code

> Open Claude Code inside an empty folder on the LOQ (for example D:\studio\lowpoly-shorts), then paste everything below the line.
> If you installed mromidev/claude-animated-shorts, first say: "Read ~/.claude/skills/cartoon-3d-short/SKILL.md for reference, but follow MY spec below where they differ."

---

You are building **"Lowpoly Shorts Studio"**, a reusable code-first studio that turns one JSON storyboard plus a voiceover into a 60-second 1080x1920 30 fps MP4. The look: **flat 2D bean-head cartoon characters on camera-facing cards inside a lit, flat-shaded low-poly 3D world**, with one caption word at a time. Don't use AI video generators. Every pixel is rendered by code.

## Stack (use exactly this)
- Remotion (latest v4) with TypeScript, plus @remotion/three (ThreeCanvas), three, @react-three/fiber, @react-three/drei, @react-three/postprocessing, @remotion/google-fonts, @remotion/captions
- Python 3.11 scripts for audio: edge-tts AND kokoro (pick with a flag), with an optional ElevenLabs path through the API key in .env. Use faster-whisper for word timestamps and ffmpeg for mixing.
- Install the Remotion agent skills first (npx skills add remotion-dev/skills) and follow /remotion-best-practices.
- Set the Chromium OpenGL renderer to "angle" in remotion.config.ts so three.js renders headless.

## Folder layout
~~~
studio/
  remotion.config.ts
  src/Root.tsx                 # registers composition "Short" (1080x1920, 30fps, duration from words.json)
  src/Short.tsx                # loads story.json + words.json, maps frame to shot
  src/engine/time.ts           # frame<->seconds, wordAt(frame), shotAt(frame)
  src/engine/camera.ts         # keyframed camera: ease-out bursts + slow push + optional dutch
  src/world/primitives.ts      # lowPolyRock, dune, mountain, tree, bamboo, grass (instanced), water plane, house, stupa cone
  src/world/worlds/*.tsx       # desert, riverbank, ladakh_village, rocky_ridge, mangrove, city_abudhabi, kitchen
  src/world/lighting.tsx       # presets: noon, golden, dusk, night (sun dir/color, hemi, fog, sky gradient)
  src/cast/drawCharacter.ts    # SVG generator: params {skin, hat, mustache, glasses, outfit, colors, expression, pose}
  src/cast/CharacterCard.tsx   # plane + texture per expression, Y-axis billboard, castShadow, alphaTest
  src/cast/sprites.tsx         # "!", "?", sparkle, zzz, sweat drop, speed lines, dust puff
  src/scenes/DiagramMap.tsx    # top-down board: map outline (GeoJSON or SVG path), dotted route draw-on, markers, labels
  src/scenes/SplitBoard.tsx    # 2-4 panel comparison board (e.g. puddle vs cone)
  src/scenes/LensVignette.tsx  # circular "satellite view" mask
  src/fx/particles.tsx         # snow, rain, spray, dust, floating rocks (seeded random - deterministic!)
  src/fx/Growth.tsx            # staggered scale-in for time-lapse (forest, ice cone), progressive removal (digging)
  src/overlay/Captions.tsx     # one word at a time
  public/voice/  public/sfx/  public/music/  public/models/ (CC0 GLBs only)
  scripts/voice.py             # script.md -> per-line audio (narrator + character voices) -> vo.wav
  scripts/align.py             # faster-whisper word_timestamps -> words.json, corrected to script spelling
  scripts/mix.py               # vo + music (ducked -9 dB under speech) + sfx cues -> mix.wav at -14 LUFS, TP -1.5
  scripts/stills.mjs           # one still per shot -> contact sheet (sheet.jpg) for QA
  stories/<slug>/script.md, story.json, words.json
~~~

## story.json schema (write it as TypeScript types plus zod validation)
~~~
{
  "slug": "paneer-ocean",
  "title": "The paneer that crossed an ocean",
  "voice": {"engine": "edge|kokoro|elevenlabs", "narrator": "en-IN-PrabhatNeural", "rate": "+15%"},
  "cast": {
    "hero":   {"skin":"#ffffff","hat":"gamcha_red_check","mustache":true,"outfit":"kurta_white"},
    "mocker": {"hat":"turban_yellow","mustache":true,"outfit":"shirt_blue","voice":"en-IN-NeerjaNeural"}
  },
  "shots": [
    {
      "id": 1, "startWord": 0, "world": "kitchen", "light": "golden",
      "camera": {"from":{"pos":[0,1.4,4],"target":[0,1.2,0],"fov":35},"to":{"pos":[0,1.4,3.2]},"ease":"burstOut","dutch":0},
      "actors": [{"id":"hero","at":[0,0,0],"expr":[{"word":0,"face":"focused"},{"word":6,"face":"smile"}],"pose":"stir"}],
      "props": ["pot","milk_can"], "fx": ["steam"], "sfx": [{"word":3,"file":"pop.wav"}],
      "dof": {"focus":"hero","bokeh":0.9}
    },
    {"id": 9, "startWord": 140, "type": "diagram", "board": {"kind":"route","from":"kitchen","to":"doorstep","dotColor":"#e53935","newColor":"#43a047"}}
  ]
}
~~~

## Look rules (match exactly)
1. **World:** low-poly faceted geometry (detail 0-1), MeshStandardMaterial flatShading:true, roughness 0.9, saturated palette per world. Soft PCF shadows from one sun, a hemisphere fill and exponential fog. The sky is a vertical gradient. **No ink outlines on the 3D geometry.**
2. **Characters:** a big white circle head (about 45% of the card height), 0.06 head-width black outline, dot eyes, thick brow strokes that change with expression, a mustache option, stick limbs (black, rounded caps) with white circle hands, flat clothes with simple pattern lines. Expressions: neutral, smile, grin, angry, shocked, sad, smug, focused, scared, crying. Poses: idle, point, arms_crossed, hammer, plant, spray, salute, cheer, walk (2-frame swap).
3. **Billboard:** rotate around Y only, toward the camera every frame. Cards cast ground shadows and are lit by the scene (MeshStandardMaterial, not pure emission), but clamp the head to stay readable white.
4. **Camera:** hold about 80% of frames. Moves are ease-out bursts (peak speed on the first frame, settling in 8-10 frames). Slow push-in (2-4%) during holds, low heights, dutch tilt for drama, top-down for diagrams. A new composition every 1.7-2.2 s.
5. **DOF:** close-ups use strong background blur focused on the speaking actor.
6. **Captions:** show only the current spoken word (merge words shorter than 0.18 s with the next). Lowercase as spoken, punctuation kept. Poppins 800 (or Montserrat 800), 64 px at 1080 width, white, -webkit-text-stroke 3px black, text-shadow 0 3px 6px rgba(0,0,0,.45). Centred, top 68%. Hard swap, no bounce. Toggle with --captions.
7. **Audio:** the voice starts at frame 1-4. Narration at 3.6-4.0 words/s. Music ducked under speech. SFX on action words (pop on sprite appear, whoosh on camera burst, thud, splash). Final mix -14 LUFS integrated.
8. **Determinism:** no Math.random(). Use seeded random (Remotion's random(seed)). Animate only from useCurrentFrame(), never from useFrame().

## Pipeline commands to create (npm scripts)
- npm run voice -- stories/<slug>, which runs voice.py then align.py and writes words.json
- npm run stills -- stories/<slug>, which writes a contact sheet. Inspect it yourself and fix cropped faces, hidden actors, or a camera inside geometry
- npm run render -- stories/<slug>, which writes out/<slug>.mp4 (H.264, CRF 18, yuv420p, 1080x1920, 30 fps)
- npm run mix -- stories/<slug>, which muxes mix.wav and writes out/<slug>-final.mp4

## Build order (stop and show me after each)
1. The scaffold plus a "hello world" ThreeCanvas with one low-poly desert and one character card. Render a 3 s test.
2. drawCharacter.ts with all expressions on one sheet PNG. Show it to me.
3. 3 worlds (desert, rocky_ridge, kitchen) plus 4 lighting presets.
4. Camera system plus the shot sequencer driven by words.json.
5. DiagramMap plus SplitBoard plus LensVignette.
6. Captions plus the audio scripts (edge-tts first, then kokoro, then ElevenLabs).
7. A full sample story: write stories/paneer-ocean/script.md (about 220 words, 8 beats: hook, mocker, setting, stakes, escalation, "You see," diagram, payoff, flip) about Pandit Ji Paneer Wale (https://panditjipaneerwale.me/), a fresh-paneer and Indian dairy/pantry shop in Abu Dhabi with same-day WhatsApp ordering. Then render it end to end.
8. A README with the exact commands, plus a "new story" checklist.

## Quality gates before you call it done
- Every shot still has no face cropped, no actor hidden behind props and no camera inside geometry.
- The caption word shows within ±2 frames of its spoken start.
- ffmpeg ebur128 measures -14 ±1 LUFS.
- Duration is 55-70 s, 1080x1920, 30 fps.
- Characters and assets are original or CC0. No frames or audio from anyone else's videos.
