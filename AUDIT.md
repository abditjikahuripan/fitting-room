# AUDIT INDEPENDEN — Prototipe HackTheFashion Global'26 "Fitting Room"

> **Update 10 Des 2026:** repo publik sudah terbit di https://github.com/abditjikahuripan/fitting-room (commit b2e117a, 9 Des) — pernyataan "Belum ada repo publik" di bawah ini adalah keadaan saat audit (9 Des), bukan keadaan sekarang. Semua temuan F1–F18 sudah diperbaiki (lihat AUDIT_FIXES.md).

**Auditor independen (bukan builder). Selesai 9 Des 2026 ~19:45 WIB. Read-only: tidak ada file yang diubah, tidak ada run Kaggle, tidak ada submit, tidak ada kontak penyelenggara, tidak ada uang keluar.**

**Verdict: PERLU PERBAIKAN** — satu temuan Sedang (F1) yang menentukan apakah jalur live bisa jalan sama sekali saat kunci datang; dua temuan foto (F2–F3) sebaiknya diperbaiki sebelum submit; sisanya koreksi kecil. Demo Mode dan Fit Verdict Engine terverifikasi benar dan tidak terdampak temuan mana pun.

## Yang diverifikasi sendiri oleh auditor (bukan percaya laporan builder)

- `npm run build` di `prototype/`: **sukses, 2,79 dtk, 9 modules** (builder klaim 2,2 dtk — selisih waktu wajar, bukan selisih substansi).
- `npm test`: **22/22 lolos** (fit engine, integritas katalog, determinisme idempotency key).
- `npm run test:e2e` (Playwright + headless Firefox, production build): **4/4 lolos, ~104 dtk, exit 0** (builder klaim 53,5 dtk — waktu bervariasi per mesin; yang penting lolos).
- Matematika Fit Verdict Engine dicek tangan: White Tee, chest 86 / waist 70 → M 100/100 Ideal; semua skor per-size (M 100 · L 82 · S 59 · XL 46 · XS 0) cocok dengan hitungan ulang dan screenshot e2e.
- Rules resmi dibaca ulang live 9 Des 2026: submission tutup **31 Des 11:45 PM UTC = 1 Jan 2027 06:45 WIB**; klausul "rules prevail" terkonfirmasi; listing 31 Des 17:00 EST (= 05:00 WIB) memang tersupersi. Koreksi deadline builder BENAR.
- Scan rahasia: tidak ada kunci asli; `clothsy_live` hanya prefix format di dokumen; tidak ada host `api.clothsyai` di kode executable; tidak ada email/telepon/alamat di kode.
- Foto: 16 file, semua JPEG asli; 3 model jelas dewasa; tidak ada foto Bos; tidak ada hotlink.

## Temuan

### SEDANG

**F1 — Jalur live seperti yang didokumentasikan akan GAGAL pada pemakaian nyata pertama.**
Bukti:
- `src/main.js` → `runTryOn('live')` mengirim `personImage: model.image` dan `garmentImage: g.image`. Untuk model sampel nilainya adalah path relatif (`assets/models/maya.jpg`, `assets/garments/white-tee.jpg`); untuk foto upload nilainya adalah data URL (`data:image/jpeg;base64,…`).
- `INTEGRATION.md` §2 (kode proxy yang direncanakan) meneruskan nilai itu verbatim sebagai `personImageUrl` / `garmentImageUrl` ke Clothsy.
- Dokumen Clothsy (BUILD_PLAN.md §2, terverifikasi dari docs): URL gambar harus HTTPS, mengembalikan gambar itu sendiri dengan HTTP 200, **tanpa redirect**. Path relatif bukan URL — Clothsy akan menjawab 400 `INVALID_IMAGE_URL`. Data URL juga bukan URL yang bisa di-fetch Clothsy.
- Klaim yang salah karenanya: README.md ("The live path is fully built; it activates the moment the key arrives"), BUILD_REPORT.md ("Live try-on wired"), komentar `main.js` ("Once the key arrives these become the uploaded-photo URL / garment URL the API expects"), dan catatan INTEGRATION.md ("The client sends the person/garment as URLs in this build") — klien TIDAK mengirim URL, ia mengirim path relatif.
Perbaikan: di proxy, (a) resolve path relatif aset menjadi URL absolut deployment (mis. `https://<host>/assets/models/maya.jpg`) atau upload via `POST /images`; (b) untuk foto upload (data URL), decode lalu `POST /images` dulu untuk mendapatkan `personImageId`, baru panggil `/tryons` dengan ID. Uji dengan `GET /account` + satu try-on live sebelum mengklaim jalur live "siap".

### KECIL

**F2 — Klaim "no readable third-party trademarks" SALAH untuk 3 dari 12 foto garmen** (dicek visual satu per satu).
- `public/assets/garments/white-shirt.jpg`: label kerah terbaca jelas **"nimble"**.
- `public/assets/garments/sage-tee.jpg`: label leher terbaca sebagian **"GRACE"**.
- `public/assets/garments/denim-trucker.jpg`: label merek merah di dalam kerah terbaca sebagian.
Ini kelas cacat yang sama dengan label "ZARA BASIC" yang builder tolak — standar yang diterapkan tidak konsisten. Perbaikan: ganti ketiga foto (atau crop labelnya) dan verifikasi ulang; lunakkan klaim di ATTRIBUTION.md/README.md sampai diganti.

**F3 — `scarlet-gown.jpg`: subjek terlihat muda** (foto gaya prom, korsase di pergelangan). Bukan jelas minor — terbaca sebagai dewasa muda — tapi ini foto yang paling dekat dengan garis "usia ambigu" yang builder sendiri pakai untuk menolak satu kandidat. Risiko: juri yang ketat bisa mempertanyakannya di bawah aturan no-minors. Perbaikan: ganti dengan model yang jelas-jelas dewasa.

**F4 — FIT_ENGINE_STUDY.md §1 langkah 3 salah menyebut titik lantai skor loose**: "linear from 100 at idealHigh down to 40 at +14 over". Faktanya lantai 40 tercapai pada **+10 over** (100 − 10×6 = 40); pada +14 nilai mentahnya 16, baru di-floor ke 40. Diverifikasi dengan menjalankan `scoreRegion` (+9 → 46, +10 → 40, +11 → 40, +14 → 40). Perbaikan: koreksi menjadi "+10 over".

**F5 — Verdict 'Good fit' adalah dead code yang tidak pernah bisa muncul.** Brute force 357.492 kombinasi pengukuran (chest 60–120, waist 50–110, hips 70–130, semua 12 garmen): **0 kali** `verdict === 'Good fit'`. Alasannya struktural: region dengan skor <100 pasti snug atau loose; kalau semua region 100, skornya 100 → cabang 'Ideal' yang terambil duluan. Tapi 'Good fit' tercantum sebagai verdict yang mungkin di BUILD_REPORT.md, FIT_ENGINE_STUDY.md, dan How-it-works (`src/main.js:476`). Perbaikan: hapus cabang `fitEngine.js:138` atau dokumentasikan sebagai unreachable; jangan daftarkan di antara verdict yang mungkin.

**F6 — Badge status live tidak punya cabang 'ready'.** `src/main.js` `headerHTML()`: kalau `liveStatus !== 'unavailable'`, badge selalu berbunyi "Live try-on: checking…" — termasuk saat `liveStatus === 'ready'`. Begitu kunci datang dan proxy jalan, badge akan selamanya bilang "checking…". Perbaikan: tambah cabang eksplisit untuk 'ready' (mis. "Live try-on: ready").

**F7 — Notice header statis dan akan basi.** Teks "Live Clothsy try-on is wired and waiting for the API key (requested 7 Dec, still not delivered)" di-render apa pun `liveStatus`-nya. Begitu live siap, notice itu salah. Perbaikan: buat notice kondisional pada `liveStatus`.

**F8 — Klaim secret-scan di BUILD_REPORT.md tidak akurat.** Tertulis "no personal data (name/email/phone/address) in src/…", padahal nama "Abdilla Al Amin" muncul di `src/main.js:3` (komentar) dan `:146` (footer). Tidak berbahaya — itu atribusi author yang memang diharapkan di submission — tapi klaimnya salah. Perbaikan: koreksi menjadi "no email/phone/address; nama muncul sebagai atribusi author".

**F9 — Checklist INTEGRATION.md §3 kontradiktif dengan dirinya sendiri.** "`git grep -i clothsy_live` must return nothing" — padahal INTEGRATION.md sendiri memuat `clothsy_live_` tiga kali, jadi grep itu selalu mengembalikan hasil. Perbaikan: batasi cek ke luar dokumen, atau grep pola kunci asli.

**F10 — Komentar tes tidak akurat.** `tests/fitEngine.test.mjs` (uji "Too snug"): "waist ease -1 (25)" — nilai sebenarnya `scoreRegion(-1, [1,6]) = 33`. Assertion tidak mengecek angka itu sehingga tes tetap lolos, tapi komentar menyesatkan pembaca. Perbaikan: koreksi menjadi 33.

**F11 — Validasi upload menerima semua `image/*`, padahal UI + API hanya JPEG/PNG.** `src/demoMode.js` `readUploadAsDataUrl` hanya cek `file.type.startsWith('image/')` — WebP/GIF lolos cek klien, lalu akan gagal di live API dengan 422 `UNSUPPORTED_IMAGE`. Perbaikan: batasi ke `image/jpeg` dan `image/png`.

**F12 — Pesan error 422 melebih-lebihkan syarat.** `src/apiClient.js` `friendlyError`: "it must clearly show exactly one adult, facing the camera". Menurut docs, `PERSON_PHOTO_REJECTED` soal foto yang tidak jelas menunjukkan tepat satu dewasa; "facing the camera" adalah rekomendasi, bukan syarat. Perbaikan: hapus "facing the camera".

**F13 — Tes e2e meng-hardcode path browser yang sudah basi.** `tests/e2e.test.mjs` `FIREFOX_BIN` menunjuk `firefox-1497`, padahal yang terpasang hanya `firefox-1572` (`~/.cache/ms-playwright/`). Tes lolos hanya berkat fallback diam-diam ke lookup default. Perbaikan: update ke `firefox-1572` atau hapus hardcode.

**F14 — "This look so far: 0 credits when live" menyesatkan.** `src/main.js` `tryOnHTML()` menghitung hanya look yang sudah disimpan, bukan garmen yang sedang dicoba — shopper yang akan menghabiskan 1 kredit membaca angka 0. Perbaikan: sertakan garmen terpilih dalam preview biaya, atau ubah wording menjadi "looks saved so far".

**F15 — Look yang disimpan tanpa result aktif salah dilabeli simulated.** `src/main.js` `saveCurrentLook()`: `simulated: state.result ? state.result.simulated : true` — look yang disimpan dari lookbar tanpa result aktif ditandai simulated meski garmennya pernah dicoba live. Edge case kecil. Perbaikan: lacak provenance live/simulated per garmen.

**F16 — Kualitas visual komposit Demo Mode lemah.** Foto garmen yang memperlihatkan orang (mis. `white-tee.jpg`: torso pria dengan lengan) ditempel sebagai persegi panjang di atas model — di screenshot e2e terlihat lengan orang lain menempel di torso Maya. Dilabeli jujur (SIMULATED), jadi patuh aturan, tapi lemah untuk standar juara. Perbaikan: pakai foto garmen flat/ghost-mannequin untuk komposit, atau crop foto garmen ke area garmen saja.

**F17 — BUILD_PLAN.md §3.4 basi soal Demo Mode.** Rencana masih menulis Demo Mode "ships with 6 pre-generated try-on results (made during build, stored as images)" — yang dibangun adalah simulasi canvas; 6 hasil asli adalah langkah mendatang (INTEGRATION.md §5). Perbaikan: anotasi rencana agar pembaca mendatang tidak mengira 6 gambar itu sudah ada.

**F18 — CREDITS_LOG.md basi soal forum.** "no reply as of 9 Dec 18:43" — BUILD_REPORT mencatat pengecekan ulang 19:20. Trivial; perbarui timestamp atau hapus klaim berwaktu itu.

## Yang terverifikasi BERSIH

- **Fit Verdict Engine**: matematika benar; contoh kerja terverifikasi tangan; semua skor per-size cocok; batas jujur (konstanta ease bukan dari data, panjang tidak dinilai, tanpa drape/stretch) didokumentasikan di FIT_ENGINE_STUDY.md.
- **Idempotency key**: `idempotencyKeyFor` deterministik (cyrb53), `idem-` + 16 hex = 21 karakter, charset legal 8–128; trade-off gagal-retry didokumentasikan jujur.
- **Demo Mode**: badge `SIMULATED PREVIEW — not a live Clothsy AI result` + latensi berlabel demo-only terverifikasi di e2e dan screenshot; tidak ada klaim yang menyamar sebagai hasil live.
- **Foto**: 16 file JPEG asli; 3 model jelas dewasa; tidak ada foto Bos; tidak ada hotlink; atribusi ada di ATTRIBUTION.md (dengan pengecualian F2).
- **Kepatuhan SK** (rules dibaca live 9 Des): tema + track Try-On Commerce dinyatakan di kode/dokumen; semua materi Inggris; consent checkbox + footer responsible-use; tidak ada minor di foto yang dikirim (kecuali F3 yang borderline); hadiah $5.000/$3.000/$2.000, judging 1–8 Jan, pemenang ~31 Jan — semua cocok dengan dokumen.
- **Polish**: verdict berkode warna, focus ring, hover/transisi — semuanya ada di build produksi (`dist/assets/*.css`).

## Yang TIDAK bisa diverifikasi auditor

- **Isi 8 foto yang ditolak** (ATTRIBUTION.md): domain `images.unsplash.com` diblokir kebijakan di lingkungan ini, jadi kandidat yang ditolak tidak bisa dilihat langsung. Alasan penolakan masuk akal dan konsisten dengan standar yang dinyatakan — tapi tidak terverifikasi independen.
- **Kecocokan ID foto Unsplash dengan file** (ATTRIBUTION.md mencantumkan ID per file): isi file cocok dengan deskripsinya, tapi byte tidak dibandingkan dengan aslinya di Unsplash (domain diblokir).
- **Budget 100 kredit**: berasal dari materi hackathon, bukan docs publik Clothsy (yang menyebut akun baru mulai 20). Wajib dikonfirmasi via `GET /account` saat kunci datang — builder sudah menandainya sendiri.
- **Jalur live end-to-end**: belum bisa jalan tanpa kunci; dan per F1, kode proxy yang didokumentasikan akan gagal pada pemakaian pertama sebagaimana tertulis.
- **Jumlah peserta**: tidak dicek live (builder juga menolak mengutipnya).

## Kesenjangan kesiapan submit (bukan cacat — tapi blocker)

1. **Belum ada repo publik** (prototipe hanya lokal; tidak ada `.git` di `prototype/`).
2. **Belum di-deploy** (Vercel direncanakan setelah kunci datang).
3. **Belum ada video demo** (direncanakan 22–24 Des; rules mewajibkan video publik 1–3 menit).
4. **Belum ada pemakaian API Clothsy sama sekali** — Stage 1 pass/fail mensyaratkan "uses the Clothsy AI try-on API". Ini blocker terbesar dan sepenuhnya bergantung pada kunci yang belum datang (forum dicek builder 19:20 WIB: masih belum ada balasan organizer).

## Rekomendasi urutan perbaikan

1. **F1 dulu** — sebelum tes live pertama; tanpa ini tes live pertama gagal dengan 400.
2. **F2 + F3** — sebelum submit; kebersihan foto di bawah juri yang ketat.
3. **F4–F18** — koreksi kecil, bisa dikerjakan dalam satu pass sebelum video/submit.
