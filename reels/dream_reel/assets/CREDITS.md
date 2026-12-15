# Asset credits

Everything here is from independent creators or community projects, under licences that allow use in
a video. No big-company asset packs are used.

## Cats — `assets/cats/`
| File | What | Author | Licence | Source |
|---|---|---|---|---|
| `cat_walk_01..10.png`, `cat_idle_01.png`, `cat_jump_04.png` | Kitten walk cycle, idle, happy hop/wink | Pooya / gameart2d.com | CC0 | https://opengameart.org/content/cat-dog-free-sprites |
| `openclipart_293789.*` | Cat silhouette with a heart-shaped tail (the "love cat" formation) | GDJ | CC0 / public domain | https://openclipart.org/detail/293789 |
| `openclipart_308483.*` | Heart paw print (the paw trail) | GDJ | CC0 / public domain | https://openclipart.org/detail/308483 |
| `openclipart_117871.*` | Big-eyed kitten (spare) | marauder | CC0 / public domain | https://openclipart.org/detail/117871 |

The kawaii cat heads used as particles, the giant heart-eyed cat face, butterflies, petals, hearts and
stars are drawn procedurally in code (`shapes.py`, `critters.py`).

## VFX textures — `assets/vfx/`
| Files | Author | Licence | Source |
|---|---|---|---|
| `star_*`, `twirl_*`, `light_*`, `smoke_*`, `circle_05`, `magic_05` | Kenney (kenney.nl) — Particle Pack | CC0 (`LICENSE-Kenney-ParticlePack.txt`) | https://opengameart.org/content/particle-pack-80-sprites |
| `rp_effect_*`, `rp_spotlight_*` | Raffaele Picca — Godot particle & VFX textures | CC0 (`LICENSE-RPicster.txt`) | https://github.com/RPicster/Godot-particle-and-vfx-textures |

## Audio — `assets/audio/` (all CC0)
| File | What | Author | Source |
|---|---|---|---|
| `snowfall_music.ogg` | Piano waltz (soundtrack) | Kistol | https://opengameart.org/content/snowfall |
| `catmint_music.ogg` | Alternative track | Kistol | https://opengameart.org/content/catmint |
| `typing_human_0*.ogg`, `keypress_enter_candidate_01.ogg` | Mechanical keyboard | unicaegames | https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes |
| `kenney_glitch_0*.ogg`, `kenney_close_02.ogg` | Glitch ticks, CRT thunk | Kenney — Interface Sounds | https://opengameart.org/content/interface-sounds |
| `digital_zap_twotone.ogg` | Zap | Kenney — Digital SFX | https://opengameart.org/content/63-digital-sound-effects-lasers-phasers-space-etc |
| `kenney_lowfreq_explosion.ogg` | Low boom | Kenney — Sci-Fi Sounds | https://opengameart.org/content/sci-fi-sounds |
| `air_move_whoosh.ogg` | Whoosh | — | https://opengameart.org/content/air-woosh-move |
| `wind_whoosh_loop.ogg` | Wind bed | — | https://opengameart.org/content/wind-whoosh-loop |
| `muffled_distant_explosion.ogg` | Shatter boom | NenadSimic | https://opengameart.org/content/muffled-distant-explosion |
| `magical_1.ogg`, `magical_2.ogg` | Magic chimes | JaggedStone | https://opengameart.org/node/29772 |
| `pleasing_bell.ogg` | Bell | Spring Spring | https://opengameart.org/content/pleasing-bell-sound-effect |
| `heartbeat_slow.ogg` | Heartbeat | bart | https://opengameart.org/content/heartbeat-sounds |
| `kitten_mew.ogg` | Kitten mew | — | https://opengameart.org/content/kitten-mew |
| `meow.ogg` | Meow | IgnasD | https://opengameart.org/content/meow |
| `pop_1.ogg`, `pop_3.ogg` | Pops | cogitollc | https://opengameart.org/content/pop-sounds |

## Fonts — `fonts/` (SIL Open Font License)
| Font | Designers | Source |
|---|---|---|
| Instrument Serif (Regular, Italic) | Rodrigo Fuenzalida, Jordan Egstad | https://github.com/Instrument/instrument-serif |
| Tenor Sans | Denis Masharov | google/fonts `ofl/tenorsans` |
| Great Vibes, Cormorant Garamond (v2 only) | Robert Leuschke; Christian Thalmann | google/fonts |

## Techniques (ideas, re-implemented — no code copied)
- Transitions/glitch/CRT ideas: gl-transitions (MIT) https://github.com/gl-transitions/gl-transitions
- Particle-to-shape morphing: kennethcachia/shape-shifter https://github.com/kennethcachia/shape-shifter (idea only)
- Curl noise for divergence-free swirls (Bridson et al. 2007)
