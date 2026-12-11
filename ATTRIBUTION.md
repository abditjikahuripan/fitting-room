# Photo attribution

All photos are from **Unsplash** (https://unsplash.com), used under the **Unsplash License** (free to use for commercial and non-commercial purposes, no permission needed, attribution appreciated but not required). Every file was downloaded into `public/assets/` — nothing is hotlinked. Each photo was visually checked on 9 Dec 2026: adult subjects only, no readable third-party trademarks, no profanity.

Three garment photos had small brand tags removed by editing on 9 Dec 2026 (audit F2): `white-shirt.jpg` ("nimble" label), `sage-tee.jpg` ("GRACE" labels), `denim-trucker.jpg` ("STORM RIDER" label) — the label areas were inpainted with the surrounding fabric (OpenCV Telea), so no readable third-party trademark remains. The scarlet gown photo was replaced the same day (audit F3) — see the rejected list.

**Note (10 Des 2026, repo review R7):** the `floral-midi-dress.jpg` model was re-evaluated with fresh eyes — a young adult (early 20s), clearly an adult, no school/prom context — and passes the same F3 standard used for the other photos. No replacement needed.

## Sample models (`public/assets/models/`)

| File | Unsplash photo ID | What it shows |
|---|---|---|
| `maya.jpg` | `photo-1515886657613-9f3515b0c78f` | Adult woman, full-length, yellow tracksuit, facing camera |
| `daniel.jpg` | `photo-1617137968427-85924c800a22` | Adult man, full-length, navy suit, facing camera |
| `theo.jpg` | `photo-1552374196-1ab2a1c593e8` | Adult man, seated full-body, camel coat |

Direct URLs follow the pattern `https://images.unsplash.com/<photo-id>?w=1000&q=80&auto=format&fit=crop`.

## Garments (`public/assets/garments/`)

| File | Unsplash photo ID | Garment |
|---|---|---|
| `white-tee.jpg` | `photo-1521572163474-6864f9cf17ab` | Classic White Tee |
| `sage-tee.jpg` | `photo-1523381210434-271e8be1f52b` | Sage Everyday Tee |
| `white-shirt.jpg` | `photo-1603252109303-2751441dd157` | Classic White Shirt |
| `grey-hoodie.jpg` | `photo-1556821840-3a63f95609a7` | Everyday Grey Hoodie |
| `crochet-poncho.jpg` | `photo-1434389677669-e08b4cac3105` | Cream Crochet Poncho |
| `denim-trucker.jpg` | `photo-1611312449408-fcece27cdbb7` | Indigo Denim Trucker Jacket |
| `sky-wool-coat.jpg` | `photo-1539109136881-3be0616acf4b` | Sky Blue Wool Coat |
| `navy-blazer.jpg` | `photo-1507679799987-c73779587ccf` | Navy Tailored Blazer |
| `floral-midi-dress.jpg` | `photo-1572804013309-59a88b7e92f1` | Floral Midi Dress |
| `burgundy-gown.jpg` | `photo-1566174053879-31528523f8ae` | Purple Off-Shoulder Evening Dress (renamed 11 Dec 2026: the photo shows a deep purple off-the-shoulder fitted dress, not a burgundy satin gown; filename/id kept for saved-look compatibility) |
| `light-jeans.jpg` | `photo-1475178626620-a4d074967452` | Light-Wash Skinny Jeans |
| `blush-trousers.jpg` | `photo-1594633312681-425c7b97ccd1` | Blush Tapered Trousers |

## Hero (`public/assets/`)

| File | Unsplash photo ID | What it shows |
|---|---|---|
| `hero-rack.jpg` | `photo-1445205170230-053b83016050` | Clothing rack in a shop window |

## Rejected during visual check (NOT in the repo)

- `photo-1529139574466-a303027c1d8b` — printed "CCCP" graphic tee (trademark-ish print)
- `photo-1551028719-00167b16eac5` — leather jacket with a readable "ZARA BASIC" label
- `photo-1541099649105-f69ad21f3246` — jeans with patches incl. "NOT YOUR BAE" text
- `photo-1542272604-787c3835535d` — folded jeans with readable Levi's marks
- `photo-1576871337622-98d48d1cf531` — graphic tees with a rude slogan/graphic
- `photo-1515372039744-b8f02a3ae446` — subject's age looked ambiguous; rejected on the no-minors rule (better safe)
- `photo-1571945153237-4929e783af4a` — tee with profanity + visible Nike logo
- `photo-1523205771623-e0faa4d2813d` — mountain landscape, not a garment
- `photo-1595777457583-95e059d581b8` — scarlet satin gown; the subject looked young/borderline (prom-style photo, wrist corsage), rejected on the no-minors rule (better safe) — replaced 9 Dec 2026 by `photo-1566174053879-31528523f8ae` (clearly-adult woman in a deep purple off-the-shoulder evening dress)
