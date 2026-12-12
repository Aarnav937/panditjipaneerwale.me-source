# Reel Lab: 5 uploaded shorts, "2D cards in a low-poly 3D world" true-story format

Made 13 Dec 2026 (IST) for Aarnav. Source: 5 MP4s he downloaded himself. They're kept in videos/ and left out of the zip.

## TL;DR
- **What it is:** a true Indian story told in about 60 s. Flat 2D bean-head cartoon characters stand on camera-facing cards inside a lit, flat-shaded **low-poly 3D world**. The voice is fast and there's one caption word on screen at a time.
- **The format:** the **Ricks Clips** true-story cartoon format ([@RicksClips3000](https://www.youtube.com/@RicksClips3000/shorts)). It's now being copied a lot with Claude Code + three.js + Remotion.
- **Who made these 5:** not confirmed. There's no watermark and the metadata is stripped. *Guess:* either Ricks Clips or a channel cloning the format with Indian stories.
- **How they're built (strong guess from the frames):** code-built 3D scenes (three.js inside Remotion, or Blender EEVEE). The characters are 2D PNG/canvas cards that always face the camera. The voice is TTS (ElevenLabs-style). Word timings come from Whisper, and captions are burned in one word at a time.
- **The one trick that makes it work:** *the voice is the clock.* Every camera move, expression swap, prop and caption is pinned to the timestamp of a spoken word. That's why it feels so tight even with simple art.
- **Difficulty:** 3.5/5 to build the engine once with Claude Code, then 2/5 per video.
- **Time:** about 6 to 10 h for the first working pipeline (starting from an open-source skill). After that, about 2 to 3 h per short (script and fact-check 45 min, voice 10 min, shot plan and stills 45 min, render 20 to 60 min, QA 20 min).
- **Cost:** ₹0 on the free path (Remotion is free for individuals and teams up to 3; Blender, DaVinci, Kokoro and edge-tts are free; Claude Code is already on your Claude Max). The paid voice is ElevenLabs Starter at $6/mo (about ₹530) or Creator at $22/mo (about ₹1,950). INR is approximate at about ₹88/USD, plus tax.

## The shared formula (all 5 follow it)
1. **Hook, 0 to 3 s:** a paradox stated as a fact, with no setup. Someone does something that looks stupid ("hammering a mountain", "spraying water into a freezing night", "tying a face to the back of his head").
2. **Mocker, 3 to 7 s:** a skeptic gets a big close-up and a sarcastic quoted line ("Are you mad?", "playing dress up?"). The hero stays calm.
3. **Backstory, about 7 to 20 s:** why he's doing it (flood, wife's death, water crisis, tiger attacks, CIA satellites).
4. **Escalation and time-lapse, 20 to 35 s:** years pass, weather overlays, growth or digging montage.
5. **The "You see," pivot or diagram, 35 to 45 s:** the mechanism shown as a top-down 2D diagram or map (Pokhran map, 770 football fields, puddle vs cone, 55 km to 15 km route, the grid of masked heads), or as an everyday analogy (a kid hiding toys, digging a brick wall with a spoon).
6. **Payoff, 45 to 58 s:** the result is shown, not explained (forest full of animals, stupa watering crops, the pass opens, the CIA panics).
7. **Mocker flips, or a twist:** the skeptic concedes or joins in, or there's a twist (the tiger says "Nice mask.").
8. **Last line ends the video.** No CTA or outro, and it often loops back to the hook (V5 Manjhi literally loops).

## Technical diagnosis
- **ffprobe:** all 5 are 720x1280, 30 fps CFR, H.264 High yuv420p, about 1.6 to 1.9 Mbps, AAC-LC 48 kHz stereo at about 131 kbps, 63.1 to 64.2 s. The brand is mp42/isom with **no encoder, handler or comment tags**. They were re-encoded on download (YouTube/IG-style 720p), so the metadata can't tell us the engine.
- **Loudness (ffmpeg ebur128):** -14.1 to -14.2 LUFS integrated, LRA 0.9 to 1.6 LU. That's heavily compressed, a wall-to-wall voice mix, and it matches the -14 LUFS measured for the reference channel in mromidev's style bible.
- **Cut rhythm:** the ffmpeg scene detector (threshold 0.3) fired 28 to 37 times per video, about one visual change every 1.7 to 2.2 s. Many of those are camera whips or flash transitions rather than hard cuts.
- **Frame inspection (I looked at the frames myself):**
  - The 3D world uses **faceted low-poly meshes with flat shading** (rocks, trees, dunes, mangroves). There's real directional light with **soft cast shadows**, a warm key with cool shadows, fog/haze, and a strong **depth-of-field blur** on backgrounds in close-ups. There are **no black ink outlines on the 3D geometry** in these 5, which is cleaner than the ink-outlined look in mromidev's skill.
  - The characters are **flat 2D vector cards**: a big white round head with a thick black outline, dot eyes, thick brows, mustaches, stick limbs with white circle hands, flat clothes with simple pattern lines (gamcha check, kurta, army uniform). Expressions swap per word. Sprites like "!", "?", sparkles and "zzz" pop next to heads. The cards cast shadows on the ground and catch scene light (dusk tint, night blue).
  - **2D diagram scenes:** a top-down flat map (India, the Sundarbans island, Manjhi's red-to-green dotted route) and a split-screen "puddle vs cone" board. The 3D camera looks straight down onto textured planes.
  - **Captions:** lowercase, 1 to 2 words, heavy rounded geometric sans (looks like Poppins/Montserrat ExtraBold; *guess*), white fill, thin black stroke plus a soft shadow, centred at about 68 to 72% of frame height, hard swap on each word with no bounce.
  - **Effects:** speed-line whooshes, sparkle stars, dust puffs, water spray particles, floating hex rocks (V1), rain/snow particles, a circular lens vignette (V1 satellite view), time-lapse growth (V2 forest, V3 stupa).

## Recommended stack for you
**Path A (recommended): Claude Code + Remotion + @remotion/three (three.js) + Kokoro/edge-tts or ElevenLabs + faster-whisper.** Start from the open-source skill that already copies this look, [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT). Then customise it with CLAUDE-CODE-PROMPT.md so it matches *this* cleaner no-ink, low-poly, Indian-character look.

**Path B: Blender (free) + blender-mcp + DaVinci Resolve or CapCut.** Go this way if you want to hand-place sets and do the final edit visually on the LOQ.

## Files in this folder
- 00-summary.md (this file)
- 01-breakdown.md: specs table plus shot lists for all 5
- COMPARISON.md: side-by-side matrix plus the 8-beat script template
- 02-research.md: verified repos, tutorials, assets and prices
- 03-replication-guide.md: Path A, Path B, audio, captions, posting, 3 twists
- CLAUDE-CODE-PROMPT.md: paste-ready build spec
- SKILLS.md: Claude Code skills and MCPs with install commands
- storyboard.jpg: 25 frames (5 per video)
- frames/v1 to v5: one frame every 3 s, named by timecode
- guide.pdf: everything combined

Note: the file order isn't the same as the watch order. **video4.mp4 = Dashrath Manjhi** and **video5.mp4 = Sundarbans tiger masks**.
