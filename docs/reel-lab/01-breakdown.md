# 01: Breakdown of all 5 shorts

## Technical specs (ffprobe and ebur128, measured on the box)
| File | Story | Duration | Video | FPS | Video bitrate | Audio | Loudness | Scene changes (thr 0.3) | Avg gap |
|---|---|---|---|---|---|---|---|---|---|
| video1.mp4 | Pokhran-II / Kalam | 63.15 s | 720x1280 H.264 High yuv420p | 30 | 1.60 Mbps | AAC-LC 48k stereo 131 kbps | -14.1 LUFS, LRA 0.9 | 32 | ~1.9 s |
| video2.mp4 | Forest Man (Jadav Payeng) | 63.32 s | same | 30 | 1.89 Mbps | same | -14.1 LUFS, LRA 1.1 | 28 | ~2.2 s |
| video3.mp4 | Ice Stupa (Ladakh) | 64.21 s | same | 30 | 1.81 Mbps | same | -14.1 LUFS, LRA 1.6 | 31 | ~2.0 s |
| video4.mp4 | Mountain Man (Dashrath Manjhi) | 63.98 s | same | 30 | 1.59 Mbps | same | -14.2 LUFS, LRA 1.1 | 37 | ~1.7 s |
| video5.mp4 | Sundarbans tiger masks | 63.64 s | same | 30 | 1.73 Mbps | same | -14.1 LUFS, LRA 1.4 | 33 | ~1.9 s |

Container tags: only major_brand=mp42 and compatible_brands=mp42isom. There's **no encoder, handler_name, comment or creation_time**, so the files were re-encoded or stripped on download and the engine can't be read from metadata. Everything about the engine below comes from looking at the frames.

## Shared anatomy

### Rendering
- **World:** real 3D with low-poly faceted meshes, flat shading, a directional sun with soft shadows, hemisphere/ambient fill and distance haze. Big painted-gradient skies (desert orange, dusk magenta, night navy). Particles for snow, rain, spray, dust and sparkles.
- **Characters:** 2D cards (transparent PNG or canvas textures) on planes that rotate around Y only to face the camera (billboard). They cast ground shadows and get tinted by the scene light. Expression and pose swaps are texture swaps.
- **Depth:** strong depth of field on close-ups. Foreground props such as grass blades, rocks and bamboo sit close to the lens for parallax.
- **2D inserts:** top-down map and diagram boards (flat textures on a plane, camera straight down), a lens-circle vignette for the "satellite view", and a split-screen board (V3 puddle vs cone).
- **Look:** saturated, warm key, cool shadows. Time of day changes with story beats (noon, then dusk, then night for the tense part).

### Camera and editing
- Mostly holds with a slow push-in. Moves are short ease-out bursts (snap zoom out in the V2 hook, whip pans), plus top-down aerials and dutch tilts for drama.
- A new composition about every 2 s. Changes are hard cuts, whip/flash transitions or quick dissolves when the location changes.
- Time-lapse beats: geometry scales or grows over 2 to 4 s (forest, ice cone, tunnel deepening).
- Every sentence is illustrated literally. Props carry the joke (an oversized cap, a goat traded for tools, a mask on the back of the head).

### Captions
- 1 to 2 words, lowercase as spoken, punctuation kept ("explain.", "solid rock!").
- Heavy rounded geometric sans, white fill, thin black outline plus a soft drop shadow, centred horizontally at about 70% height.
- Hard swap on each word, synced to the word timestamps. No karaoke highlight and no bounce.

### Audio
- One fast narrator (TTS-sounding, ElevenLabs-style) plus distinct character voices for quoted lines (skeptic, official, tiger).
- A light underscore whose mood changes per story (tense cinematic V1, cheerful V2, suspense V5) with lots of cartoon SFX (pop, whoosh, splash, growl, bee buzz, rock crumble, trumpet).
- Mastered loud: -14 LUFS, LRA about 1 LU. The voice sits on top and the music ducks.

### Storytelling
- A true Indian "underdog who looked crazy" story. One named hero, one mocker and a 3-act structure in 60 s (see COMPARISON.md).

## Shot lists
Beat timings come from the video-watching helper's second-by-second pass. Scene-change times come from ffmpeg (≈ marks a beat timing that's approximate).

### V1: Pokhran-II / Kalam (video1.mp4)
| # | Time | Dur | On screen | Angle / framing | Move |
|---|---|---|---|---|---|
| 1 | 0:00-0:03 | 3 s | Scientist in a desert camp pulls an oversized green army cap on (HOOK) | Medium, eye level | Slow push-in, speed lines |
| 2 | 0:03-0:07 | 4 s | Confused soldiers; "He was not a soldier. Though that cap is two sizes too big." | Medium 2-3 shot | Cut on line |
| 3 | 0:07-0:13 | 6 s | Scientist points up; low-poly satellite plus red target reticles | Low angle, then insert | Tilt up |
| 4 | 0:13-0:19 | 6 s | Satellite shines a green beam on India; circular lens vignette | Space wide, then globe | Push into globe |
| 5 | 0:19-0:23 | 4 s | American control room, analyst with headset | Medium CU | Hold |
| 6 | 0:23-0:34 | 11 s | Night digging vs morning sand and trucks covering everything up (white outline marks dig spots) | Wide high angle | Day/night swap cuts |
| 7 | 0:34-0:39 | 5 s | Flat 2D map of India highlighting Pokhran | Top-down | Zoom to marker |
| 8 | 0:39-0:43 | 4 s | Analogy: child hides toys as mom walks in (indoor room set) | Medium | Hold, quick action |
| 9 | 0:43-0:46 | 3 s | Camo net fades in over the test site from the satellite view | Top-down | Fade overlay |
| 10 | 0:46-0:53 | 7 s | Desert floor erupts into floating hex rocks; CIA panic | Wide, then CU | Shake, burst |
| 11 | 0:53-1:02 | 9 s | Celebration; defeated CIA agent; scientist salutes and the cap pops off | Medium, then CU | Pop, sparkle, loop feel |

Scene changes (s): 1.5, 3.8, 5.5, 7.4, 9.6, 11.5, 12.9, 15.8, 18.8, 20.4, 21.8, 23.9, 27.0, 30.6, 34.4, 36.0, 37.3, 39.7, 43.1, 46.0, 48.0, 49.4, 51.5, 52.7, 56.6, 57.5, 59.6, 61.1, 62.0

### V2: Forest Man (video2.mp4)
| # | Time | Dur | On screen | Angle / framing | Move |
|---|---|---|---|---|---|
| 1 | 0:00-0:03 | 3 s | Hero plants a green stick in desert sand (HOOK) | Medium | Snap zoom out to a barren riverbank |
| 2 | 0:03-0:05 | 2 s | Mustached skeptic yells "waste of time" | CU | Cut |
| 3 | 0:05-0:07 | 2 s | Hero crosses arms, unbothered | Medium CU | Hold |
| 4 | 0:07-0:15 | 8 s | 1979 flood flashback; dead 2D snakes with X eyes on hot sand | Wide, then top-down | Rain FX, pan |
| 5 | 0:15-0:20 | 5 s | Idea sparkle; bamboo planting montage | Medium/wide | Quick cuts |
| 6 | 0:20-0:22 | 2 s | Cartoon 2D wave splashes him | Medium | Splash SFX |
| 7 | 0:22-0:28 | 6 s | Two govt officials end the project and leave (dusk) | Medium | Lighting shift |
| 8 | 0:28-0:34 | 6 s | Aerial time-lapse of the forest growing; "Forest Man" | High angle, then medium | Growth scale-up |
| 9 | 0:34-0:45 | 11 s | Scale comparison: 770 green football-field grid morphs to Central Park | Top-down | Morph |
| 10 | 0:45-0:48 | 3 s | 2008: officials return to a dense bamboo forest ("!") | Medium 2-shot | Pop sprite |
| 11 | 0:48-0:56 | 8 s | 2D animals appear: elephant, deer, rhino, tiger | Medium | Pops |
| 12 | 0:56-0:58 | 2 s | Skeptic returns holding a plant | Medium | Hold |
| 13 | 0:58-1:03 | 5 s | 2015 Padma Shri; cheering with an elephant | Medium CU | Sparkle |

Scene changes (s): 3.5, 4.5, 5.1, 5.8, 8.3, 11.3, 16.8, 23.1, 26.3, 28.5, 31.5, 34.1, 36.2, 39.1, 45.0, 48.4, 50.4, 51.2, 52.1, 54.1, 56.6, 58.4, 59.7, 60.7, 62.0

### V3: Ice Stupa (video3.mp4)
| # | Time | Dur | On screen | Angle / framing | Move |
|---|---|---|---|---|---|
| 1 | 0:00-0:03 | 3 s | Hero sprays water into a freezing night ("On purpose.") (HOOK) | Medium, night snow | Push-in |
| 2 | 0:04-0:06 | 3 s | Older character yells about wasting water | Big CU | Cut |
| 3 | 0:07-0:16 | 9 s | Dry brown terraced fields plus a goat; village with prayer flags | Wide | Slow pan |
| 4 | 0:17-0:21 | 4 s | 2D sleeping glacier/cloud ("zzz") plus a smug 2D sun | Flat inserts | Pop |
| 5 | 0:22-0:24 | 2 s | Shivering reaction CU | CU | Shake |
| 6 | 0:25-0:30 | 5 s | Time-lapse: spray builds a low-poly ice cone ("It's called…") | Wide/low | Growth |
| 7 | 0:31-0:40 | 9 s | Three engineers/students (2014, "test"); pipe close-up | Medium 3-shot, insert | Cuts |
| 8 | 0:41-0:45 | 4 s | Split-screen top-down board: flat puddle melts fast vs tall cone survives | Top-down | Hold, then sun slides |
| 9 | 0:46-0:53 | 7 s | Angry, confused sun vs the stupa | Medium | Push-in |
| 10 | 0:54-1:00 | 6 s | Stupa melts into a stream watering crops; green sprout ("of May") | Wide/high | Pan along stream |
| 11 | 1:01-1:04 | 3 s | Older character concedes; both spray water happily | Medium 2-shot | Hold |

Scene changes (s): 3.3, 4.5, 5.7, 6.5, 7.2, 9.3, 11.7, 12.2, 13.1, 16.0, 16.8, 22.4, 23.8, 25.1, 26.2, 27.4, 31.3, 37.7, 41.2, 46.5, 48.3, 49.8, 52.0, 53.8, 56.1, 57.3, 61.3, 63.0

### V4: Mountain Man, Dashrath Manjhi (video4.mp4)
| # | Time | Dur | On screen | Angle / framing | Move |
|---|---|---|---|---|---|
| 1 | 0:00-0:02 | 2 s | Hero hammering a low-poly rock wall (HOOK) | Medium | Speed lines |
| 2 | 0:03-0:06 | 4 s | Skeptic villager: "Are you mad? … solid rock!" plus a "!" sprite | Medium 2-shot | Cut |
| 3 | 0:07-0:10 | 4 s | Overhead red dotted 55 km path around the mountain | Top-down | Path draws on |
| 4 | 0:11-0:18 | 8 s | Wife Falguni's injury and passing | Medium CU | Dim light |
| 5 | 0:19-0:23 | 5 s | Sun and rain weather overlays (years pass), night | Wide | Overlay swaps |
| 6 | 0:24-0:26 | 3 s | Trades a goat for tools | Medium 2-shot | Hold |
| 7 | 0:27-0:31 | 5 s | Heroic pose plus sparkle ("You see,") | Wide low | Push |
| 8 | 0:32-0:37 | 6 s | Time-lapse: hammering deeper (1960 →) | Wide | Rocks pile up |
| 9 | 0:38-0:41 | 4 s | Analogy: man digging a brick wall with a spoon for 22 years | Medium CU | Hold |
| 10 | 0:42-0:44 | 3 s | 3D rock collapse; light floods through | Wide | Debris physics |
| 11 | 0:45-0:49 | 5 s | Triumphant in the 360 ft pass; village beyond | Medium/wide | Push |
| 12 | 0:50-0:54 | 5 s | Overhead map: 55 km red route becomes a 15 km green dotted route | Top-down | Path animate |
| 13 | 0:55-0:58 | 4 s | 2007 state funeral salute (dusk) | Medium 3-shot | Hold |
| 14 | 0:59-1:03 | 5 s | Villagers and a goat walk through today; loops back to the hammering | Medium, then CU | Seamless loop |

Scene changes (s): 1.3, 3.0, 4.6, 7.4, 8.4, 11.0, 11.4, 11.7, 12.3, 15.4, 16.8, 18.5, 19.4, 20.5, 21.3, 22.6, 23.8, 26.6, 27.8, 29.8, 32.6, 35.6, 37.6, 40.4, 40.8, 42.1, 43.2, 45.3, 48.8, 50.0, 55.1, 57.6, 59.4, 61.8, 62.7

### V5: Sundarbans tiger masks (video5.mp4)
| # | Time | Dur | On screen | Angle / framing | Move |
|---|---|---|---|---|---|
| 1 | 0:00-0:03 | 3 s | Man ties a second face mask to the back of his head (HOOK) | Medium | Push-in |
| 2 | 0:03-0:07 | 4 s | Mangrove river; floating 2D tiger head; blue-shirt skeptic: "playing dress up?" | Medium 2-shot | Cut |
| 3 | 0:08-0:13 | 6 s | "Trust the face." (honey collector) | CU | Hold |
| 4 | 0:14-0:21 | 8 s | Dusk sky transition; tiger stalking | Wide, low | Slow track |
| 5 | 0:22-0:28 | 7 s | Night honeycomb; skeptic CU "It's right behind you!" plus "!" | CU | Snap |
| 6 | 0:28-0:34 | 6 s | Top-down Sundarbans island; grid of masked workers | Top-down | Pan |
| 7 | 0:34-0:40 | 7 s | 1980s forest official hands out masks; top-down stalking diagram with a red arrow | Medium, then top-down | Arrow animates |
| 8 | 0:41-0:48 | 8 s | Flashback: confused tiger ("?") | Medium | Hold |
| 9 | 0:49-0:57 | 9 s | Night: tiger leaps, shocked by the mask's eyes ("Wait, he can see me?") | Wide, then big CU | Whip |
| 10 | 0:58-1:04 | 6 s | Twist: tiger realises it's a mask, "Nice mask.", pounce, cut | CU | Speed lines, hard cut |

Scene changes (s): 1.9, 3.1, 4.0, 5.6, 6.8, 7.2, 8.0, 11.0, 12.0, 13.3, 14.5, 18.0, 19.1, 20.1, 24.2, 26.2, 27.5, 28.5, 34.7, 37.3, 40.5, 42.7, 44.2, 48.8, 52.2, 52.9, 53.3, 56.0, 60.1, 61.5, 62.4
