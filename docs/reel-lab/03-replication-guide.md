# 03: Replication guide (make your OWN 2D-in-3D true-story shorts)

**Difficulty:** 3.5/5 to build once, then 2/5 per video. **Time:** about 6 to 10 h for the first pipeline, then about 2 to 3 h per short.
**Rule:** your story, your cast, your voice. Use these 5 for the *format*, never re-upload them, and use Instagram's in-app audio for any trending sound.

## What you need
| Thing | Free (first) | Paid (optional) |
|---|---|---|
| Laptop | Lenovo LOQ (its RTX GPU helps render speed) | None |
| AI builder | Claude Code (your Claude Max) | None |
| Node 20+, Python 3.11, ffmpeg, Git, uv | Free | None |
| Engine | Remotion + @remotion/three (free for you) | None |
| Voice | Kokoro or edge-tts (en-IN voices) | ElevenLabs Starter ≈ ₹530/mo |
| Word timing | faster-whisper | None |
| Assets | Kenney / Quaternius / Poly Pizza (CC0 or check licence) | None |
| Finish (optional) | DaVinci Resolve (LOQ), CapCut (S25) | CapCut Pro |
| Phone | Samsung S25 for previewing, the cover frame and posting | None |
You don't film anything for this format. The S25 is for checking the render on a real phone screen and for posting.

## Path A (recommended): Claude Code + Remotion + three.js
**Architecture:** one JSON storyboard, then voice, then word timings, then shots pinned to words, then a ThreeCanvas scene, then caption overlay, then audio mix, then an MP4.

1. **Install the base skill (UNTESTED here):**
~~~
git clone https://github.com/mromidev/claude-animated-shorts ~/.claude/skills/cartoon-3d-short
npx skills add remotion-dev/skills   # official Remotion agent skills
~~~
   On Windows, use %USERPROFILE%\.claude\skills\ instead. Set REMOTION_TMP to a big drive, because the skill's README warns each bundle copies about 1.3 GB.
2. **Create the project:** npx create-video@latest --skills, then npm i three @react-three/fiber @remotion/three @types/three @react-three/drei.
3. **Paste CLAUDE-CODE-PROMPT.md** into Claude Code inside that folder. It scaffolds the reusable studio: world primitives, a character-card rig, diagram scenes, captions, audio sync and the JSON schema.
4. **Write the script** using the 8-beat template in COMPARISON.md: about 220 words, the hook as line 1, one mocker line in quotes, a "You see," pivot, a payoff line last.
5. **Voice:**
   - Free: edge-tts --voice en-IN-PrabhatNeural --rate=+15% --text-file script.txt --write-media vo.mp3. Use a second voice for the mocker lines.
   - Paid: ElevenLabs. Pick one narrator voice plus 2 to 3 character voices and render each line separately.
   - Speed it up with ffmpeg atempo=1.1 if it's slower than about 3.7 words/s.
6. **Word timings:** faster-whisper with word_timestamps=True gives words.json ({word, start, end}). Fix spellings back to your script.
7. **Shot plan:** story.json lists about 25 to 32 shots. Each one has a start word, world, camera from/to, cast with expression per word, props, fx and a diagram flag. Rule: a new composition every 1.7 to 2.2 s, and the camera holds 80% of the time with ease-out bursts.
8. **Stills first:** render one still per shot (npx remotion still), check them on a contact sheet for cropped faces and hidden actors, then fix.
9. **Render:** npx remotion render at 1080x1920, 30 fps, H.264 CRF about 18. The LOQ's GPU is used through Chrome's ANGLE/GL flags (see the Remotion docs on the OpenGL renderer).
10. **Mix:** narration on top, music ducked about 8 to 10 dB below the voice, SFX on action words. Normalise to -14 LUFS (ffmpeg loudnorm=I=-14:TP=-1.5:LRA=7).

### How each look element works in code
- **Low-poly world:** Three.js IcosahedronGeometry/ConeGeometry/CylinderGeometry with low detail, MeshStandardMaterial({flatShading:true}). Add random vertex jitter for rocks and dunes and instanced meshes for grass and trees. Use a DirectionalLight with soft PCF shadows plus a HemisphereLight and fog.
- **Character cards:** draw the character in SVG (head circle r=0.5, 6 px outline, stick limbs, white circle hands, flat clothes) and rasterise to a texture per expression. Put it on a PlaneGeometry and rotate it toward the camera only around Y each frame. Set castShadow on with alphaTest 0.5.
- **Expressions per word:** cast[i].expr = [{word: 12, face: "angry"}, …]. Look up the current frame's word index and swap the texture.
- **Camera:** keyframes {frame, pos, target, fov}. Interpolate with Remotion's interpolate() plus Easing.out(Easing.cubic). Add a small sine drift during holds.
- **Depth of field:** postprocessing DepthOfField (from @react-three/postprocessing), focused on the speaking character.
- **Diagrams and maps:** a PlaneGeometry with a canvas texture (map outline, dotted path). The dotted path draws on by revealing dashes over frames. The camera goes top-down.
- **Captions:** an HTML/AbsoluteFill overlay above the ThreeCanvas showing the current word: a heavy rounded sans (e.g. Poppins 800 via @remotion/google-fonts), 64 px at 1080 width, white, 3 px black -webkit-text-stroke plus a soft shadow, top at 68%.
- **Time-lapse growth:** scale objects from 0 to 1 with staggered delays (forest, ice cone) or remove rock chunks progressively.

## Path B: Blender + blender-mcp + DaVinci / CapCut (visual route)
1. Install Blender (free) on the LOQ, then uv, then run **uvx mcp-for-blender setup** (from the blender-mcp README), or **claude mcp add blender uvx mcp-for-blender**, and install the add-on with **uvx mcp-for-blender install-addon** (UNTESTED here).
2. In Claude Code: "Build a low-poly Ladakh village set: flat-shaded mountains, terraced fields, prayer flags, soft sun, fog." Import Kenney/Quaternius GLBs for props.
3. Characters: draw PNG poses (Claude can write an SVG/canvas generator). In Blender, go to Add > Image > Mesh Plane (built-in), use an Emission or Principled shader with alpha, and add a **Damped Track / Locked Track constraint to the camera** so the cards face the lens.
4. Animate the camera per beat in EEVEE (set Depth of Field on the camera, F-stop about 1.4 for close-ups). Render a 1080x1920 PNG sequence at 30 fps.
5. **DaVinci Resolve (free) on the LOQ:** import the PNG sequence plus the VO, then go to Fairlight and duck the music under the VO. For captions use Subtitles > Create Subtitles from Audio (Studio-only on some versions). Otherwise import an SRT from faster-whisper, set 1 word per line, white, Poppins ExtraBold, black stroke 3, position Y about 30% from bottom. Deliver H.264 1080x1920 30 fps.
6. **CapCut on the S25 (alternative finish):**
   - New project, add the rendered MP4, set aspect 9:16.
   - Text > Auto captions, set language English, then Generate.
   - Tap the captions and choose Style: white, bold rounded font, Stroke black. Set Template to none (no bounce) and Words per line 1 to 2 if the option is shown. Drag them to about 70% height.
   - Audio > Extract or Sounds to add SFX on the action words, then use Volume to set the music at about 20%.
   - Export at 1080p, 30 fps.

## Captions, hashtags, posting
- **Caption template:** "[Hook line]. True story 🇮🇳 #shorts #indianhistory #truestory #[hero] #[place]"
- **Cover:** the hook frame with the hero mid-action.
- Post as a YouTube Short first, then the Reel. Use Instagram in-app music if you add trending audio. Reply to the first comments quickly.

## 3 original twists (so it's never a copy)
1. **Pandit Ji Paneer Wale: "The paneer that crossed an ocean"** ([panditjipaneerwale.me](https://panditjipaneerwale.me/)).
   - Hook: "He promised fresh paneer in Abu Dhabi the same day you ask. Everyone laughed."
   - Mocker: "Fresh? It'll be rubber by noon!"
   - Show low-poly milk being boiled, curdled and pressed, then a WhatsApp chat bubble, then a delivery scooter across a low-poly Abu Dhabi skyline.
   - The "You see," diagram is a top-down map from kitchen to doorstep with a ticking clock.
   - Payoff: the mocker orders 2 kg.
   - Make one per product (paneer, malai, ghee) and run it as a series.
2. **Indian jugaad and tech underdogs:**
   - ISRO's rocket parts carried on a bicycle (1963).
   - Mumbai dabbawalas' colour-code system (top-down Mumbai rail map diagram).
   - UPI beating cards.
   - Each episode has the same 8 beats with a new world.
3. **Wild true local stories from Mumbai and the UAE:**
   - Kandivali or Western Line legends, or how the Bandra-Worli Sea Link was built.
   - Abu Dhabi pearl divers before oil, with a diagram of breath-hold depth.
   - Fact-check with 2 sources per story and put the sources in the description.

## Quick-start checklist
- [ ] Install Node 20, Python 3.11, ffmpeg, Git and uv on the LOQ
- [ ] Clone mromidev/claude-animated-shorts into ~/.claude/skills/
- [ ] npx skills add remotion-dev/skills
- [ ] New Remotion project, then paste CLAUDE-CODE-PROMPT.md
- [ ] Write a 220-word script (8 beats), voice it with edge-tts/Kokoro, get words.json
- [ ] story.json, stills, fixes, render, mix to -14 LUFS
- [ ] Check it on the S25, then post with 3 to 5 hashtags
