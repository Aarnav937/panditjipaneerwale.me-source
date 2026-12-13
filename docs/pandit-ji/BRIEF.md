# Pandit Ji Paneer Wale: video brief

Status: research + demo stage. Nothing gets made at full length until the owner approves the demo.

## What the owner wants

- **5 short animated ads** answering one question: *why buy from Pandit Ji Paneer Wale?*
- **Paneer is the hero product.** Milk and other dairy come second.
- **Look:** semi-realistic 2.5D. *Not* the flat cartoon bean-head style of the earlier story videos. Use the shop's own photos and product images wherever possible.
- **Voice:** Hindi text-to-speech, run locally. No ElevenLabs for now.
- **Captions:** Hinglish, in Roman script ("Roz subah taaza paneer").
- **Honesty:** no false facts. Mild, obvious puffery is fine ("ghar jaisa swaad"); big unprovable claims are not.
- **Law:** follow UAE advertising and consumer-protection rules. The business is in Abu Dhabi.
- **Order of work:**
  1. Research better animation (GitHub).
  2. Research a better Hindi TTS.
  3. Send a demo for approval.
  4. Make the 5 videos (later, only after approval).

## The business, from its website repo (`Aarnav937/panditjipaneerwale.me`)

| Fact | Where it comes from | Use in ads? |
|---|---|---|
| Name: Pandit Ji Paneer Wale; legal/sign name: RRC International General Trading | `src/data/store.js`, shop-front photo | Yes |
| Physical shop in Abu Dhabi (F9QJ+F6F) | `store.js` | Yes |
| WhatsApp / phone +971 52 467 6306 | `store.js` | Yes (end card) |
| Website panditjipaneerwale.me | README | Yes (end card) |
| Free delivery across Abu Dhabi | `store.js`, TrustBar | Yes, if still true. **Owner to confirm** minimum order / areas |
| Open daily, store visits + delivery | `store.js` | Yes |
| Paneer "made fresh every morning" / "prepared in-house every morning" | Hero, OurStore | **Core claim. Owner must confirm** it is literally true (made in-house, daily) |
| "Made fresh 05:00 AM today" | Hero | Avoid exact time unless true every day |
| 150+ products (Amul, Everest, Bikaji, Ching's, Satvik, Wagh Bakri…) | Hero, `products.js` (~160 items) | Yes ("150+ desi products") |
| Fresh Paneer 500 g AED 20 (list 21); Malai Paneer 1 kg AED 30; Khoa 1 kg AED 50 / 500 g AED 30 | `products.js` (live prices come from Supabase) | Avoid prices in videos: they change, and UAE rules want advertised prices honoured |
| Organic Fresh Milk 1.5 L; Al Dayaa organic cow curd 1 kg; Al Dayaa organic white butter 250 g | `products.js` | Yes, as "organic" **only because the brand labels them organic**. Don't call our own paneer organic |
| Same price online as in-store (paneer) | `products.js` description | Maybe. Owner to confirm it holds for everything |

### Claims on the website we will NOT repeat in ads (unless the owner can prove them)

- "Abu Dhabi's #1 Fresh Artisan Dairy": superlative, needs proof.
- "4.9 / 5.0 (1,450+ Happy Homes)": needs a verifiable source (e.g. Google reviews count).
- The three testimonials (Fatima A., Rohit S., Mariam K.): only usable if they are real customers who agreed to it.

These are also a risk on the live website itself; worth reviewing separately.

### Assets available (all owned by the shop, from the website repo)

- Product photos: paneer block (`packs/product-3.webp`), malai paneer (`product-51`), khoa (`product-50`), organic milk bottle (`product-193.png`), Al Dayaa curd (`product-194.png`), Al Dayaa butter (`product-195.webp`), ~160 grocery packs.
- Scenes: `shop-front.png` (real shop sign at night), `store-interior.webp`, `hero-kitchen.webp` (warm kitchen, paneer cubes), `plate-marble.webp`, `offers-banner.webp` (paneer cubes + spices).
- Colours: the website uses saffron / royal gold / deep maroon (`tailwind.config.js`).

Third-party brand packs (Amul, Everest…) may appear as "products we stock", never as an endorsement.

## Five video ideas (draft, to refine after research + demo)

1. **"Roz subah, taaza paneer"**: freshness. Paneer made in the morning, soft enough to press with a finger, on your plate the same day.
2. **"Ghar jaisa swaad"**: what you cook with it. Palak paneer, paneer tikka, malai paneer and khoa for mithai.
3. **"Ek WhatsApp, free delivery"**: convenience. Message, order, delivered anywhere in Abu Dhabi.
4. **"Subah ki chai se raat ke khaane tak"**: the dairy range. Organic milk, curd, white butter.
5. **"Ek dukaan, saara desi saamaan"**: one stop. Paneer + 150+ Indian staples, real shop you can visit.

Each ends on the same card: logo/name, "Order on WhatsApp +971 52 467 6306", panditjipaneerwale.me.

## Production rules

- 1080x1920, 30 fps, −14 LUFS. Length 30–60 s, to settle with the demo.
- Hindi voice script (Devanagari) and Hinglish caption script, kept word-for-word in sync.
- Captions 1–3 words, synced to the voice.
- Every factual line traces to this brief's table or a cited source; see the compliance checklist once research lands.
- No fake customers, ratings, competitor bashing or health claims ("high protein", "boosts immunity") unless the product label supports them.

## Open questions for the owner

1. Is paneer really made in-house every morning? Where (the Abu Dhabi shop)?
2. Free delivery: whole of Abu Dhabi? Any minimum order or delivery time promise?
3. Is the organic milk also Al Dayaa? (The bottle label shows the Al Dayaa logo.)
4. Any real customer reviews (Google Maps) we may quote, with permission?
5. Logo file? (The site uses text; the shop sign shows "RRC".)
