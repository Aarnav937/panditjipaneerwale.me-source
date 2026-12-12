# SKILLS.md: Claude Code skills, MCPs and CLIs for this style
All repos and docs were checked live on 13 Dec 2026. **None of the install commands below have been run** (UNTESTED). They're copied from each project's README or docs. Install only from the original repos: the getkeyframes guide found many zero-star copies of these skills.

## Skills (copy into ~/.claude/skills/ ; on Windows %USERPROFILE%\.claude\skills\)
| Skill | Install | What it unlocks |
|---|---|---|
| **cartoon-3d-short** by [mromidev](https://github.com/mromidev/claude-animated-shorts) | git clone https://github.com/mromidev/claude-animated-shorts ~/.claude/skills/cartoon-3d-short | The full 2D-in-3D pipeline (three.js in Remotion), style bible, reference frames, synthesized audio. Say "Use the cartoon short skill and make a short about …" |
| **cartoon-3d-short (universal fork)** by [VUXXE](https://github.com/VUXXE/cartoon-3d-short) | git clone https://github.com/VUXXE/cartoon-3d-short ~/.claude/skills/cartoon-3d-short (use instead of the above, not alongside it) | Adds free local voices (Chatterbox/Kokoro/Piper/edge-tts), faster-whisper timing, a Polyfork low-poly asset CLI, procedural SFX |
| **/2d-in-3d** by [Manickavasagan-26](https://github.com/Manickavasagan-26/2d-stickman-in-3d-world-skill) | Copy the repo's 2d-in-3d folder to ~/.claude/skills/2d-in-3d/ | Bring your own script.txt + voiceover.wav, get word-cued expressions, camera, single-word captions and a 1080x1920 MP4 |
| **Remotion Agent Skills** ([remotion-dev/skills](https://github.com/remotion-dev/skills)) | npx skills add remotion-dev/skills (or, inside a Remotion project, npx remotion skills add; or gh skill install remotion-dev/skills) | /remotion-best-practices, /remotion-create, /remotion-render, /remotion-captions, /remotion-maps (route animations for your diagrams), /remotion-docs |
| **Anthropic example skills** ([anthropics/skills](https://github.com/anthropics/skills)) | See the repo README | Templates for writing your own skill (e.g. save your finished studio as a "lowpoly-short" skill) |

How skills work: a folder holding SKILL.md with name + description frontmatter. The folder name becomes the /command ([docs](https://code.claude.com/docs/en/skills)).

## MCP servers
| MCP | Install | Unlocks |
|---|---|---|
| **Blender** ([ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp), now mcp-for-blender) | Install uv, then run uvx mcp-for-blender setup, or: claude mcp add blender uvx mcp-for-blender. Add-on: uvx mcp-for-blender install-addon | Claude builds low-poly sets, places image-plane characters and sets cameras inside Blender (Path B) |
| **ElevenLabs** ([elevenlabs/elevenlabs-mcp](https://github.com/elevenlabs/elevenlabs-mcp)) | claude mcp add elevenlabs --env ELEVENLABS_API_KEY=YOUR_KEY -- uvx elevenlabs-mcp | Narrator + character voices, voice design, sound effects from text (free tier is 10k credits/mo) |
Claude Code MCP syntax reference: [code.claude.com/docs/en/mcp](https://code.claude.com/docs/en/mcp) (claude mcp add [options] <name> -- <command> [args...]).

## CLIs and libraries
| Tool | Install | Use |
|---|---|---|
| Remotion | npx create-video@latest --skills | New project with skills |
| @remotion/three | npm i three @react-three/fiber @remotion/three @types/three | 3D inside Remotion |
| edge-tts | pip install edge-tts | Free neural TTS + SRT |
| Kokoro | pip install kokoro soundfile | Free local TTS |
| Chatterbox | pip install chatterbox-tts | Free expressive TTS / cloning (GPU) |
| faster-whisper | pip install faster-whisper | Word timestamps (word_timestamps=True) |
| whisperX | pip install whisperx | Sharper alignment |
| @remotion/install-whisper-cpp | npm i @remotion/install-whisper-cpp | Whisper from Node |
| ffmpeg | winget install Gyan.FFmpeg (Windows) | Mix, loudnorm, frame QA |
| uv | Official installer (see the blender-mcp README; on Windows: winget install --id=astral-sh.uv -e) | Needed for uvx MCPs |

## Search terms if you want more skills
"cartoon-3d-short skill", "2D characters in 3D world Claude skill", "Ricks Clips Claude skill", "remotion three.js shorts skill". Check the repo owner, stars and creation date before installing.
