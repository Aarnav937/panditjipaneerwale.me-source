# Pandit Ji videos: research notes (13 Dec 2026)

Six research agents ran on 13 Dec 2026, using web search and fetch. Anything marked *unverified* was not confirmed at its primary source. None of this is legal advice: confirm the permit points with ADDED / TAMM / the Media Council.

## 1. Animation: semi-realistic 2.5D on a CPU-only render box

**Recommended direction: a hybrid built on real photos.**
- **Photo plates for the shop and food.** Each plate gets a depth map, then a slow camera move in three.js: a displaced plane, or a parallax shader on one quad.
- **Product cutouts** on their own layers in front.
- **One grade pass:** AgX tone mapping, a warm LUT, vignette and frame-seeded grain.
- **Cheap polish:** steam sprites driven by `@remotion/noise`, plus transitions and light leaks at the cuts.

| Need | Pick | Licence | Notes |
|---|---|---|---|
| Depth from a photo | Depth Anything V2 **Small** (`depth-anything/Depth-Anything-V2-Small-hf`) | Apache-2.0 | Base/Large/Giant are CC-BY-NC: never use them. Tested here: 4 photos in ~14 s on CPU (`studio/scripts/depth.py`). |
| Product cutouts | BiRefNet (lite), via rembg or ONNX | MIT | rembg's *default* model is BRIA RMBG, which needs a paid commercial licence. Always name the model. |
| Hole filling behind cutouts | LaMa (via IOPaint batch, CPU) | Apache-2.0 | Optional; small camera moves hide most gaps. |
| Post FX | `@react-three/postprocessing` 3.2.2 + `postprocessing` 6.39.6 | MIT / Zlib | postprocessing 6.x peers `three <0.188`. Time-based effects (grain, N8AO accumulate) must be driven from `useCurrentFrame()`. |
| Lighting | drei `Environment` with self-hosted Poly Haven HDRIs (`brown_photostudio_*`, `comfy_cafe`) + `ContactShadows frames={1}` | CC0 / MIT | Skip PCSS, transmission, full-res SSAO and CameraMotionBlur around 3D: too slow on SwiftShader. |
| Grade without WebGL | `@remotion/effects` (lut, vignette, lightLeak…) | Remotion licence | The Remotion company licence is needed if the business has more than 3 employees. |
| Semi-real people | MakeHuman/MPFB2 characters (CC0 output) + Mixamo or Mesh2Motion animations, toon/rim shaded GLB | CC0 / Mixamo terms OK for rendered video | Needs Blender to build. Microsoft Rocketbox (MIT) is archived. Ready Player Me shut down Jan 2026. |
| 2D rig alternative | Rive via `@remotion/rive` | runtime MIT | The free editor tier adds a splash screen; a paid tier removes it. |

**Rejected:**
- 3d-ken-burns (CC BY-NC-SA, CUDA).
- Wav2Lip (non-commercial).
- LivePortrait (its InsightFace models are non-commercial; GPU only).
- MuseTalk and Hallo (GPU only).
- DepthFlow (AGPL-3.0; GPU-free rendering unverified).

**Estimated render speed (a guess):**
- A DOM/photo-only Remotion frame is ~30–80 ms, so 1–3 min per 60 s video.
- The current flat 3D takes 6–8 min per 60 s video.

## 2. Hindi text-to-speech

**Local, commercially usable:**
1. **Indic Parler-TTS** (AI4Bharat, Apache-2.0, 0.9B). Native Hindi speakers Rohit and Divya. **Gated on Hugging Face**: needs a free account and token (the owner declined this for now).
2. **IndicF5** (MIT, 0.4B, also gated). Clones one fixed reference clip, so the voice is the most consistent of the options.
3. **Chatterbox Multilingual Hindi** (`ResembleAI/Chatterbox-Multilingual-hi`, MIT, not gated). Adds an inaudible watermark. Hindi quality is untested; it is installed in a scratch venv for a test.
4. **Kokoro** Hindi voices (Apache-2.0, already set up). Tested: intelligible, but it mispronounces "WhatsApp" and "Pandit". It gives word timings from `pred_dur`.

**Not commercially usable:**
- XTTS-v2 (CPML).
- MMS-TTS (CC-BY-NC).
- F5-TTS base weights (CC-BY-NC).
- Piper hi_IN voices (non-commercial data).
- Fish-Speech.
- edge-tts (not licensed for this).

**Word timestamps:** synthesise per phrase, then CTC forced alignment. Use `ai4bharat/indicwav2vec-hindi` (Apache-2.0, gated) with `torchaudio.functional.forced_align`, or Whisper word timestamps as a fallback. Do **not** use torchaudio MMS_FA (CC-BY-NC).

**Cloud (for comparison):**

| Service | Free tier | Paid | One ~900-char video | Commercial | Timestamps |
|---|---|---|---|---|---|
| ElevenLabs | 10k credits/mo | Starter $6/mo, 30k credits | ~900 credits (450 on Flash) | **Not on free tier**; yes on Starter | yes, per character |
| Azure Speech | F0 0.5M chars/mo | $15 / 1M | ~$0.014 | standard Azure terms | yes, WordBoundary |
| Google Cloud TTS | 1M chars/mo (Chirp 3 HD) | $30 / 1M | ~$0.027 | yes | Neural2/WaveNet only (SSML marks) |
| Sarvam Bulbul V3 | ₹100 credit | ₹30 / 10k chars | ~₹2.7 | terms not stated | none documented |

The owner's "10,000 tokens per video" assumption is wrong: one video is ~900 credits, so the free tier is about 11 videos a month. The real blocker is that free-tier output is not licensed for commercial use.

## 3. UAE advertising rules: checklist for the scripts

**DO**
- Add **Arabic** text (at least an end card). Consumer Protection Law 15/2020, Art. 26: consumer-facing ads "shall be made in Arabic, other languages may be used in addition."
- Check the **ADDED advertising permit** (via TAMM) before paid or boosted posts. Abu Dhabi fines run AED 3,000–10,000.
- Use only provable claims:
  - Paneer made in-house daily: keep production records.
  - Free delivery across Abu Dhabi: state any minimum order or area limits.
  - WhatsApp ordering.
- Say "organic" only for products whose **pack carries organic certification** (Al Dayaa curd and butter, the organic milk), and show the pack. UAE rule: ≥95% organic ingredients, with a certification body named on the label.
- Show prices only if they are current, with a date or "prices may change". Better: leave them out.
- Keep puffery plainly as opinion: "Ghar jaisa swaad", "Pandit Ji ka bharosa".
- Show families and women modestly. Use licensed music only. No ritual or puja imagery used for selling.

**DON'T**
- Say "#1", "best in Abu Dhabi", "only" or "sabse best" as fact, or knock competitors.
- Show "was/now" prices, "% off" or "limited offer" without an ADDED promotion licence (Law 15/2020 Art. 18; fake discounts count as misleading under Art. 1).
- Use "4.9/5", "1,450+ Happy Homes" or testimonials unless they are real, traceable and current.
- Call our own paneer organic. Avoid "100% pure", "natural", "no adulteration" and "preservative-free" without lab or label proof. UAE.S/GSO 2576:2021 governs "fresh/natural/pure"; its text is unverified.
- Make health claims ("high protein", immunity…) without the product's own nutrition analysis (GSO 2333).

**Safe general facts:**
- Paneer is a fresh, unaged, non-melting cheese made by curdling hot milk with acid (citric or lactic acid, or sour whey). It needs no rennet.
- Paneer naturally contains protein. USDA FDC 2705740 lists 15.9 g / 100 g; don't quote numbers unless they come from our own label.
- Milk is a natural source of calcium and protein (keep this generic).
- Paneer is central to Indian vegetarian cooking: palak paneer, paneer tikka, matar paneer.
- Khoa (mava) is milk slowly reduced by evaporation, and is the base of many Indian sweets.
- Fresh paneer is perishable: keep it refrigerated.

**Risk on the live website** (worth fixing separately):
- "Abu Dhabi's #1": high risk.
- "4.9/5 (1,450+)": medium-high unless it reproduces a named, dated platform rating.
- The three testimonials: medium unless they come from real customers who consented.

**Sources:**
- Al Tamimi media-law summaries ([Dec 2025](https://www.tamimi.com/law-update/technology-edition/articles/media-law-and-advertising-standards-in-the-uae-key-rules-and-restrictions/), [Oct 2026](https://www.tamimi.com/law-update/the-technology-issue-2026/articles/uae-advertiser-permit-applicability-for-sole-establishments-only-part-2/))
- [Consumer Protection Law 15/2020 (FAOLEX)](https://faolex.fao.org/docs/pdf/uae218797E.pdf)
- [Organic decision 84/2012 (FAOLEX)](https://faolex.fao.org/docs/pdf/uae143076E.pdf)
- [GSO 2333:2022](https://www.gso.org.sa/store/standards/GSO:810816/GSO%202333:2022?lang=en)
- [GSO 2576:2021](https://www.gso.org.sa/store/standards/GSO:781596/GSO%202576:2021?lang=en)
- [Gulf News: Advertiser Permit](https://gulfnews.com/living-in-uae/telephone-internet/advertiser-permit-uae-who-needs-it-and-how-to-apply-online-1.500278441)
- [Gulf News: ADDED social-media ads](https://gulfnews.com/living-in-uae/ask-us/attention-influencers-and-businesses-abu-dhabi-licensing-requirements-for-social-media-ads-effective-july-1-1.1718979789559)
- [Gulf Today: Media Council 20 standards](https://www.gulftoday.ae/news/2025/05/31/uae-reveals-20-binding-standards-for-media-content-with-fines-of-up-to-dhs2-million)
- [The National: fake reviews](https://www.thenationalnews.com/news/uae/2026/10/16/dubai-police-arrest-group-over-fake-reviews-can-bad-review-land-you-in-trouble/)

## 4. Asset caution

`store-interior.webp` and `hero-kitchen.webp` on the website look AI-generated: the kitchen window shows a palace dome. Don't present them as the real shop. The real photo is `shop-front.png` (the RRC International General Trading sign).
