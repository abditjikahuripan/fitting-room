# Credit log — Clothsy API (100 try-ons per team)

Rule: 1 credit per finished try-on; failures refund automatically. Never run
the same person+garment twice (idempotency key per unique combination; cache
results by hash). Log every live try-on here with date, garment, result and
latency. Demo Mode costs 0 credits and is never logged here.

## Budget plan (from BUILD_PLAN.md)

| Use | Credits |
|---|---|
| First live test + latency measurement | ~5 |
| Dev & QA of the flow | ~30 |
| 6 pre-generated Demo Mode results (real API) | ~6–10 |
| Video shoot takes | ~10 |
| Buffer for judges' live testing + fixes | ~30 |
| Reserve (do not touch unless needed) | ~15 |

## Log

| Date (WIB) | Garment | Person | Result | Latency | Credits used | Running total |
|---|---|---|---|---|---|---|
| 11 Des 2026 ~03:11 WIB | — | — | **Kunci API TIBA** via Gmail dari Hack The Fashion (subjek "Your Clothsy AI API key for HackTheFashion Global'26") — klaim email: 100 try-on credits. Kunci disimpan lokal di `../.clothsy_api_key` (chmod 600, di luar repo git; TIDAK ditulis di sini). | — | 0 | 0 / 100 |
| 11 Des 2026 ~05:41 WIB | — | — | **GET /account GAGAL — tidak ada respons.** `curl` ke `api.clothsyai.fabricvton.com/api/v1/account` menggantung ~600 detik lalu `Empty reply from server` (curl 52, HTTP 000). Saldo kredit BELUM terkonfirmasi. Persetujuan (approval) untuk aksi ini habis waktu (timed out) — TIDAK dicoba ulang, menunggu keputusan parent. Tidak ada kredit terpakai (tidak ada try-on yang dimulai). Kemungkinan: host API tidak merespons dari VM ini / perlu jalur lain (cek konektivitas, atau coba via proxy Vercel sesudah deploy). | ~600 dtk (timeout) | 0 | 0 / 100 |
| 11 Des 2026 ~05:52–05:59 WIB | — | — | **RETRY (disetujui parent) — 3x GET /account `-m 30` GAGAL lagi** (curl 28 timeout 30 dtk, HTTP 000, 0 byte). **Diagnosis: host TIDAK down** — DNS OK (198.18.150.134), egress VM normal (example.com 200, github.com 200), `HEAD /` API root → 302 (0,58 dtk), docs → 308, `GET /api/v1/` → 404 cepat, `GET /account` tanpa auth → 401 cepat (0,40 dtk). **Lalu percobaan verbose BERHASIL: HTTP 200 `{"credits":100,"scope":"key"}` dalam 1,77 dtk → SALDO TERKONFIRMASI 100 kredit.** Kesimpulan: stall sesaat di sisi server (transient), bukan jaringan/TLS/DNS VM. Bukti lengkap: `../hidden_files/clothsy-diagnosis-2026-12-11.md`. | 30 dtk × 3, lalu 1,77 dtk | 0 | 0 / 100 |
| 11 Des 2026 ~06:00 WIB | Classic White Tee | Maya | **TRY-ON LIVE PERTAMA — SUKSES.** `POST /images` maya.jpg → 201, white-tee.jpg → 201; `POST /tryons` → 202 (id b685f300-8272-44e0-a3b5-1e41a64a5d10, pending); poll 2,5 dtk → success di poll #3. **Hasil terverifikasi visual: Maya memakai white tee polos, latar lapangan basket + celana kuning sama seperti foto asli — hasil AI asli, bukan komposit.** Gambar tersimpan di `/tmp/clothsy-first-tryon/result.jpg` (183.969 byte, 1000×1384); resultUrl kedaluwarsa ~11 Des 23:00 WIB. Saldo sesudah: 99. | **22 dtk total** (upload ~4 dtk, create ~5 dtk, render ~13 dtk) | 1 | 1 / 100 |
| 11 Des 2026 ~06:00 WIB | Classic White Tee | hero-rack.jpg (landscape, tanpa orang) | **BAD-PHOTO TEST — 422 sesuai ekspektasi.** `POST /tryons` → HTTP 422 `PERSON_PHOTO_REJECTED`: "We couldn't see a face clearly. Please use a well-lit photo with the face visible." Tidak ada try-on dibuat, tidak ada kredit terpakai. Jalur error 422 + pesan ramah terkonfirmasi bekerja. | 7 dtk | 0 | 1 / 100 |
| 11 Des 2026 ~06:02–06:03 WIB | Floral Midi Dress | Maya | **SUKSES.** `POST /tryons` pertama → HTTP 502 `START_FAILED` ("No credit was used"); retry SEKALI sesudah 10 dtk dengan Idempotency-Key baru → 202 (id d3515c6a-30b8-429e-8e20-ca052347a83b), success di poll #3. Hasil: `files/demo-results/maya-floral-midi-dress.jpg` (250.233 byte, 1000×1384). | **27 dtk total** | 1 | 2 / 100 |
| 11 Des 2026 ~06:03 WIB | Denim Trucker Jacket | Maya | **SUKSES.** `POST /tryons` → 202 (id 123eaaa1-9c7a-4aa2-b6ab-abcf3de968a3), success di poll #3. Hasil: `files/demo-results/maya-denim-trucker.jpg` (210.335 byte, 1000×1384). | **25 dtk total** | 1 | 3 / 100 |
| 11 Des 2026 ~06:03–06:04 WIB | Navy Blazer | Daniel | **SUKSES.** `POST /tryons` → 202 (id aae6cf09-88c4-48b1-a554-f58a42d2444b), success di poll #3. Hasil: `files/demo-results/daniel-navy-blazer.jpg` (194.280 byte, 1000×1500). | **26 dtk total** | 1 | 4 / 100 |
| 11 Des 2026 ~06:04 WIB | White Shirt | Daniel | **SUKSES.** `POST /tryons` → 202 (id 82b9841b-021c-4618-bacd-dafa751e9d35), success di poll #3. Hasil: `files/demo-results/daniel-white-shirt.jpg` (195.172 byte, 1000×1500). | **26 dtk total** | 1 | 5 / 100 |
| 11 Des 2026 ~06:04–06:05 WIB | Grey Hoodie | Theo | **SUKSES.** `POST /tryons` → 202 (id ce469727-a006-47b6-92eb-8fc8f0310504), success di poll #3. Hasil: `files/demo-results/theo-grey-hoodie.jpg` (323.208 byte, 1000×1500). | **28 dtk total** | 1 | 6 / 100 |
| 11 Des 2026 ~06:05 WIB | — | — | **SALDO AKHIR TERKONFIRMASI via GET /account: 94 kredit tersisa** (99 − 5 = 94 ✓). Batch 5/5 sukses, tanpa pengganti, tanpa kegagalan 422. | — | 0 | 6 / 100 |
