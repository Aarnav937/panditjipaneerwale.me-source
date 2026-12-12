# 02: Research (every link was checked live on 13 Dec 2026 IST)

## 1. Format and creator
- **Format origin: Ricks Clips** ([YouTube @RicksClips3000](https://www.youtube.com/@RicksClips3000/shorts)) makes true-story shorts with flat round-head characters in lit 3D sets. Namu wiki lists a debut of 1 Sep 2025, about 101K subscribers and about 264M views as of 25 Oct 2026 ([namu](https://namu.moe/w/Ricks%20Clips)). Revid measured 15 of its shorts from 19 Oct to 6 Nov 2026 at 167M views total, with a median length of 64 s ([revid.ai](https://www.revid.ai/true-story-cartoon-shorts)).
- **Uploader of these 5:** not confirmed (no watermark, metadata stripped). *Guess:* Ricks Clips itself or an Indian-stories clone. Side note: Reddit posts from 5 Jul 2026 say Zack D. Films also did a Dashrath Manjhi short ([r/youtubeindia](https://www.reddit.com/r/youtubeindia/comments/1uo9ftg/finally_zack_d_films_animated_the_story_of/)). Zack D. Films is full-3D Blender, so that's the same story but not this look.
- **Script formula, measured:** mromidev's style bible (from 20 shorts of the reference channel): voice from frame 1, 3.5 to 4.1 words/s, -14 LUFS, hook = a paradox stated as fact, mockery, the "You see," pivot (14/20), ironic payoff, no CTA ([STYLE_BIBLE.md](https://github.com/mromidev/claude-animated-shorts/blob/main/references/STYLE_BIBLE.md)).
- **The 6 beats with an example breakdown:** [revid.ai true-story cartoon shorts](https://www.revid.ai/true-story-cartoon-shorts)
- **2.5D explained, plus a 33,000-frame study and a free kit by caesar (@caesarscales):** [Subclip guide](https://www.subclip.app/blogs/how-to-make-2-5d-animation-shorts) and the [Blender version of the prompt](https://www.subclip.app/agent-skills/community/examples/2-5d-stickman-animation-prompt). His chain is ElevenLabs voice (sped up with FFmpeg), Whisper word times, canvas-drawn characters, a three.js camera plan, Blender sets, EEVEE render, Mixkit/Pixabay SFX, 1 to 2 word captions and an FFmpeg mix.
- **Which free skill is the one from the viral tutorials:** [getkeyframes guide](https://getkeyframes.com/blogs/guides/faceless-shorts-skill). It says mromidev/claude-animated-shorts had 5,957 stars on 3 Dec 2026 and warns that many zero-star copies of skills run scripts on your PC, so install from the original maker.
- **Ricks Clips how-to (ovideo):** [ovideo.io](https://ovideo.io/resources/how-to-make-videos-like-ricks-clips)

## 2. GitHub repos by pipeline layer
All of these returned HTTP 200 on github.com on 13 Dec 2026. I didn't list star counts because GitHub's API rate-limited me, apart from the one star count quoted above.

### a. Ready-made "2D characters in a 3D world" Claude skills (start here)
| Repo | What it is | Fit |
|---|---|---|
| [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) | The original free skill (MIT) from Mr omi's tutorial. three.js inside Remotion, ink outlines, lens blur, gliding cameras, synthesized march music and SFX, a style bible and 38 reference frames | **Best base.** Turn the ink off and switch to faceted low-poly to match these 5 |
| [VUXXE/cartoon-3d-short](https://github.com/VUXXE/cartoon-3d-short) | A fork that works with Claude/Gemini/Codex. Local Chatterbox/Kokoro/Piper/edge-tts voices, faster-whisper timing, a Polyfork catalogue of 3,086 low-poly GLBs, procedural SFX, -15 LUFS mastering | Good for **free voices plus low-poly asset search** |
| [Manickavasagan-26/2d-stickman-in-3d-world-skill](https://github.com/Manickavasagan-26/2d-stickman-in-3d-world-skill) | The /2d-in-3d skill: your script plus voiceover give stick characters in three.js, word-cued expressions and camera, single-word captions, 1080x1920 30 fps | Closest to **"bring your own VO"** |
| [baerozgaarmard/animated-shorts-skill](https://github.com/baerozgaarmard/animated-shorts-skill) | Bean-head cards plus a painted 3D world, Remotion + three.js + Python DSP audio | Alternative |
| [DuongVuIT/video-short-animation](https://github.com/DuongVuIT/video-short-animation) | A code-first studio: 2D characters in a 3D world, local TTS with word timing, synthesized music, Modal GPU rendering, frame QA (README in Vietnamese) | Reference for **scaling up** |
| [thuann-vn/claude-3d-animated-shorts](https://github.com/thuann-vn/claude-3d-animated-shorts) | A mromidev fork with real 3D characters | Only if you want full 3D later |
| [stepupgaming/stick-shorts-starter](https://github.com/stepupgaming/stick-shorts-starter) | A free local pipeline with Blender EEVEE stick figures, faster-whisper, captions and assembly | **Path B** reference |
| [lucas-martinic/polyfork-catalog](https://github.com/lucas-martinic/polyfork-catalog) | A catalogue of low-poly model kits | Assets |

### b. Engine (code to video)
| Repo | Role |
|---|---|
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | React to MP4, frame-exact rendering. Free for individuals and companies up to 3 people ([license](https://www.remotion.dev/docs/license/pricing)) |
| [@remotion/three docs](https://www.remotion.dev/docs/three) | ThreeCanvas: R3F inside Remotion, driven by useCurrentFrame(). Install: npm i three @react-three/fiber @remotion/three @types/three. Use the "angle" GL renderer for server/CLI rendering |
| [remotion-dev/template-three](https://github.com/remotion-dev/template-three) | Minimal Remotion + R3F boilerplate |
| [remotion-dev/template-tiktok](https://github.com/remotion-dev/template-tiktok) | TikTok-style word captions with Whisper.cpp |
| [pmndrs/react-three-fiber](https://github.com/pmndrs/react-three-fiber) | The React renderer for three.js |
| [pmndrs/drei](https://github.com/pmndrs/drei) | Helpers, including [Billboard](https://drei.docs.pmnd.rs/abstractions/billboard) (camera-facing cards). Lock it to the Y axis for this look |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | The 3D library (plain-JS route) |
| [spite/ccapture.js](https://github.com/spite/ccapture.js) | Fixed-framerate canvas capture if you skip Remotion |
| [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) (now redirects to ahujasid/mcp-for-blender) | Lets Claude Code drive Blender: build low-poly sets, place image-plane characters |

### c. Faceless-shorts generators (compared)
| Repo | What it does | Why it's NOT this style |
|---|---|---|
| [harry0703/MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | Topic to script to stock footage + TTS + subs | Stock clips, no 3D scene |
| [RayVentura/ShortGPT](https://github.com/RayVentura/ShortGPT) | Shorts automation framework | Stock/AI images |
| [gyoridavid/short-video-maker](https://github.com/gyoridavid/short-video-maker) | MCP/REST short maker (Remotion + stock video) | Good captions, no 3D world |
These are useful for ideas on captions, TTS and upload, but this look needs a **3D scene engine** (Remotion + three.js, or Blender).

### d. Captions and word timing
| Repo / doc | Role |
|---|---|
| [@remotion/captions](https://www.remotion.dev/docs/captions) | Caption types plus TikTok-style pages |
| [@remotion/install-whisper-cpp](https://www.remotion.dev/docs/install-whisper-cpp) | Installs whisper.cpp from Node and returns word timestamps |
| [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp) | Fast local Whisper |
| [SYSTRAN/faster-whisper](https://github.com/SYSTRAN/faster-whisper) | pip install faster-whisper. transcribe(..., word_timestamps=True) |
| [m-bain/whisperX](https://github.com/m-bain/whisperX) | Sharper word alignment plus diarization (pip install whisperx) |
| [linto-ai/whisper-timestamped](https://github.com/linto-ai/whisper-timestamped) | Alternative word timestamps |
| [francozanardi/pycaps](https://github.com/francozanardi/pycaps) | Animated subtitles with Python + CSS (if you burn captions outside Remotion) |

### e. Voice and SFX
| Repo | Role | Cost |
|---|---|---|
| [hexgrad/kokoro](https://github.com/hexgrad/kokoro) ([model](https://huggingface.co/hexgrad/Kokoro-82M)) | 82M local TTS, pip install kokoro soundfile | ₹0 |
| [rany2/edge-tts](https://github.com/rany2/edge-tts) | Microsoft Edge neural voices, writes MP3 + SRT, includes Indian-English voices | ₹0 (online) |
| [resemble-ai/chatterbox](https://github.com/resemble-ai/chatterbox) | Open-source expressive TTS with cloning, pip install chatterbox-tts (GPU preferred) | ₹0 |
| [elevenlabs/elevenlabs-python](https://github.com/elevenlabs/elevenlabs-python) | Official SDK | Paid tiers |
| [elevenlabs/elevenlabs-mcp](https://github.com/elevenlabs/elevenlabs-mcp) | Official MCP: TTS, voice design, SFX from Claude Code | Free tier 10k credits/mo |
| [Mixkit SFX](https://mixkit.co/free-sound-effects/) | Free SFX | ₹0 |
| Pixabay sound effects (pixabay.com/sound-effects) | Free SFX. The page returned 403 to my fetch, so I couldn't check it | ₹0 |

## 3. Free low-poly assets
- [Kenney](https://kenney.nl/assets): CC0 nature, town and vehicle kits
- [Quaternius](https://quaternius.com): CC0 low-poly packs (nature, animals, buildings)
- [Poly Pizza](https://poly.pizza): searchable low-poly GLBs (check each model's licence)
- [OpenGameArt](https://opengameart.org): mixed licences, check each one
- [Polyfork catalog](https://github.com/lucas-martinic/polyfork-catalog): 47 kits (it's also wired into VUXXE's skill)
- Characters: **draw them yourself in code** (SVG or canvas). Big white circle head, thick outline, stick limbs, flat clothes. That's what every repo above does, and it keeps the cast 100% yours.

## 4. Tutorials
- Mr omi, [How to Make Viral Animated Shorts Using Claude (Full Workflow)](https://www.youtube.com/watch?v=OtbLL6OBNE4). This is the tutorial behind mromidev's skill.
- [Subclip: How to make 2.5D animation shorts with bean-head characters](https://www.subclip.app/blogs/how-to-make-2-5d-animation-shorts)
- [Subclip: caesar's Claude + Blender prompt](https://www.subclip.app/agent-skills/community/examples/2-5d-stickman-animation-prompt)
- [Remotion Agent Skills docs](https://www.remotion.dev/docs/agents/skills)
- [Claude Code skills docs](https://code.claude.com/docs/en/skills) and [Claude Code MCP docs](https://code.claude.com/docs/en/mcp)

## 5. Prices (INR approximate at about ₹88/USD, before GST)
| Item | Free option | Paid option |
|---|---|---|
| Engine | Remotion (free ≤3 people), three.js, Blender | Remotion company licence (not needed for you) |
| AI coding | Claude Code on your existing Claude Max | (already paid) |
| Voice | Kokoro / edge-tts / Chatterbox, ₹0 | ElevenLabs Starter $6/mo ≈ ₹530; Creator $22/mo ≈ ₹1,950 ([pricing](https://elevenlabs.io/pricing)) |
| Word timing | faster-whisper / whisper.cpp, ₹0 | None |
| Edit / finish | DaVinci Resolve free ([link](https://www.blackmagicdesign.com/products/davinciresolve)), CapCut free | CapCut Pro (optional; check the in-app price) |
| SFX / music | Mixkit, YouTube Audio Library, Instagram in-app audio | None |

## 6. Posting approach (guidance, not measured)
- YouTube Shorts is this format's home, and Instagram Reels works too. Post when your audience is online. For India-story content, test 7 to 9 PM IST against 12 to 2 PM IST over 2 weeks and keep the winner.
- 3 to 5 hashtags max: one broad (#shorts / #reels), one niche (#indianhistory, #truestory), one topic (#dashrathmanjhi). Use the hook line as the title.
- Risk in one line: YouTube won't monetize channels that repeat the same template with the same outcome ("repetitious content"), so change the story, cast and world each time ([getkeyframes summary of the YouTube rule](https://getkeyframes.com/blogs/guides/faceless-shorts-skill)).
