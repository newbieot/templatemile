# Changelog

## v26.81 — Pergantian model OCR otomatis pada 15 Januari

- Memakai GPT-6 Luna Fast dengan cadangan GPT-6 Luna sampai 14 Januari 2027. Mulai 15 Januari 2027 pukul 00.00 WIB, model utama beralih ke DeepSeek V4.1 Flash dengan cadangan GLM-5.3-Flash.
- Jadwal berlaku untuk OCR PDF, alur Kamera dan Review, serta verifikasi wilayah CN23. Halaman yang sudah terbuka juga memperbarui pilihan model saat jadwal tiba.

## v26.80 — Mile Kiriman Lokal Helper 0.1.1: perbaikan validasi Berat, tombol + Koli, dan ranking kode pos

- Memperbaiki error `Berat harus angka` pada `#koli_weight` setelah klik `Paket` dengan `fillSettled()` / `fillWeight()` yang menunggu Vue `nextTick` menyinkronkan nilai ke `<el-input>` sebelum `blur()` dan mengulang validasi otomatis bila `.el-form-item.is-error` masih aktif.
- Menambahkan `waitActionButton()` untuk menunggu tombol `+ Koli (ALT+W)`, `+ Paket (ALT+R)`, dan `Bayar (ALT+P)` benar-benar aktif/tidak `disabled`, serta membaca langsung dialog `.el-message-box` atau pesan validasi form jika Mile menolak entri.
- Meningkatkan `scoreRegionText()` dengan pencocokan kata alamat (`Alamat Penerima`) dan memakai ulang kode pos terkunci (`77111`) untuk baris 2–9 pada alamat tanpa prefiks `KEL./KEC./KOTA`, serta memperbaiki reset `scrollLeft` Firefox pada `#namapenerima`.

## v26.79 — Default GPT-6 Luna Fast dengan fallback otomatis GPT-6 Luna

- Menjadikan `gpt-6-luna-fast` (GPT-6 Luna Fast, USD $0.053/$0.15 per 1 juta token) sebagai default AI untuk seluruh alur OCR web (`/app`, `/beta`, `/mitigasi`), Mile Camera (`/camera`, `/review`, dan metadata handoff Android), serta verifikasi wilayah luar kota CN23, dengan `gpt-6-luna` (GPT-6 Luna, USD $0.035/$0.10) sebagai fallback otomatis ketika permintaan mengalami error.
- Menyesuaikan payload verifikasi wilayah CN23 (`buildNationalRegionVerificationBody`) agar kompatibel penuh dengan parameter OpenAI/GPT (`max_completion_tokens`, `reasoning_effort: low`, `response_format: json_object`, tanpa `temperature`/`max_tokens`).
- Memperbarui versi gateway (`20261223-26.79-gpt6-luna-fast-default`) dan cache-busting aset (`20261223-gpt6-luna-fast-1`) agar seluruh browser langsung memakai default baru.

## v26.78 — Sinkronisasi katalog 35 model vision CosmosIn (23 Desember 2026)

- Memperbarui allowlist gateway `_worker.js`, kedua runtime AI (`ai-pdf-beta-r2.js` dan `ai-pdf-v16-19.js`), pemformatan label Log Kamera (`camera-sync.js`), serta pilihan `#aiModel` pada `/app`, `/beta`, `/mitigasi`, dan `/review` ke seluruh **35 model vision aktif** dari katalog CosmosIn 23 Desember 2026 (diurutkan menaik dari tarif input USD per 1 juta token mulai dari `subq-savant-1.4` gratis hingga `kimi-k3.1-pro-abliterated`), lengkap dengan `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash:eco`, `deepseek-v4.1-flash:netra`, `deepseek-v4.1-flash-abliterated-fast`, `deepseek-v4-pro:eco`, `gemini-4-hydrogen`, `gemini-helium`, seri `gpt-6*` & `*-fast`, seri `glm-5.3*`/`glm-5.4:eco`, `hy4-flash`, seri `kimi-k3*`, seri `minimax-m3/m3.1/m4:eco`, serta `qwen3.8-27b` & `qwen4-35b-abliterated`.
- Menghapus alias lama CosmosIn yang sudah tidak tersedia dan mengecualikan 7 model non-OCR (4 model teks tanpa vision, 2 model generasi gambar, 1 model embedding), dicatat pada `docs/cosmosin-models-20261223.json` dan `docs/vision-models-20261223.md`.
- Memperluas dukungan parameter/timeout keluarga `gemini-*` (`gemini-3.8-flash`, `gemini-4-hydrogen`, `gemini-helium`) dan `deepseek-*` serta menaikkan anggaran token probe **Tes layanan AI** ke 2048 token agar model penalaran (reasoning) dapat diuji satu per satu tanpa terpotong.
- Default OCR tetap `deepseek-v4.1-flash` dengan fallback otomatis `deepseek-v4.1-flash:fenrir`; seluruh model vision lainnya dapat dipilih manual dan diuji langsung satu per satu.

## v26.77 — Akurasi kode pos resmi Pos Indonesia / MileApp untuk seluruh Kota Batam

- Menyelaraskan seluruh 64 kelurahan di 12 kecamatan Kota Batam pada `assets/data/postcodes-indonesia.json` dan `assets/js/postcode-national.js` ke kode pos resmi PT Pos Indonesia / MileApp (termasuk Batam Kota `29411`–`29415`, Nongsa `29416`–`29419`, Batu Ampar `29421`–`29424`, Bengkong `29426`–`29429`, Lubuk Baja `29431`/`29433`–`29436`, Batu Aji `29441`–`29444`, Sekupang `29445`–`29449`, Sagulung `29451`–`29456`, Sei Beduk `29461`–`29464`, Bulang `29471`–`29476`, Galang `29481`–`29488`, dan Belakang Padang `29491`–`29496`), menggantikan kode lama non-MileApp yang sebelumnya membuat tujuan Batam salah terbaca di laporan resi MileApp.
- Mencegah bentrokan nama kelurahan berakhiran `KOTA` dengan prefiks `KOTA BATAM` (`KEC. LUBUK BAJA KOTA BATAM` dan `KEC. SAGULUNG KOTA BATAM`) baik di mode Campuran/CN23 maupun mode Lokal Batam, sehingga `Baloi Indah`, `Batu Selicin`, dan `Tembesi` tidak tertimpa `Lubuk Baja Kota` atau `Sagulung Kota`.
- Menambahkan dukungan alias `SEI` ↔ `SUNGAI`, `TJ`/`TG`/`TJG` ↔ `TANJUNG`, `KP` ↔ `KAMPUNG`, nama kelurahan ber-kurung (`Mangsang`, `Sembulang`, `Galang Baru`, `Karas`), ejaan `Duriangkang`/`Duriangka`, `Pulau Terung`/`Pulau Terong`, prefiks `KOTAMADYA`, serta lokasi terverifikasi `Rutan Batam` / `Lapas Batam` (Tembesi, Sagulung `29452`).
- Memastikan kelurahan Batam yang terbaca mengalahkan kode pos lama/bertentangan yang tercetak pada label di mode Lokal Batam maupun Campuran, serta memperbarui versi matcher dan cache aset (`20261217-batam-pos-1`) agar batch kamera lama otomatis dihitung ulang.

## v26.76 — Mile Kiriman Lokal Helper 0.1.0 (Khusus Kiriman Lokal / Multi-Paket)

- Menambahkan ekstensi Chrome (`downloads/Mile-Kiriman-Lokal-Helper-0.1.0.zip`) dan Userscript Firefox/Violentmonkey (`downloads/Mile-Kiriman-Lokal-Helper.user.js`) khusus untuk halaman `/new-transaction` di Mile.
- Otomatis mematikan switch **By Provinsi**, mengekstrak `KEL./KEC./KOTA` dari Alamat Penerima maupun kolom wilayah terpisah, mencocokkan wilayah secara berjenjang, mengisi ID Pelanggan, selalu menimpa ulang Pengirim sesuai Excel setelah klik **Paket**, mencentang Surcharge **Insurance** bila Asuransi = `Ya`, menjalankan **Koli → Paket** untuk tiap baris hingga menekan **Bayar** pada baris terakhir.
- Ditambahkan sebagai kartu dan panduan khusus di `/unduhan` dengan `Cache-Control: no-store` untuk semua file `.user.js`.

## v26.75 — Helper 0.2.18: reset posisi scroll/kursor input di Firefox

- Mereset `setSelectionRange(0, 0)` dan `scrollLeft = 0` saat `fill()` selesai mengisi kolom di `extensions/mile-cn23/form.js` agar di Firefox/Violentmonkey awal teks (seperti huruf `S` pada `SUROYO CENTRE INDONESIA` dan `K` pada `KEPALA MTSN 1 BENGKALIS`) tidak tergeser keluar sisi kiri kotak input setelah `blur()`.

## v26.74 — Helper 0.2.17: akurasi wilayah satu kecamatan & Userscript Firefox (Violentmonkey)

- Memperbarui **Mile CN23 Helper 0.2.17** dengan peringkat wilayah berjenjang pada kolom `#addressDetail`: prioritas cocok persis Kelurahan + Kecamatan + Kota/Kab (termasuk batas nama kelurahan tepat, ejaan rapat seperti `TANJUNGBATU BARAT`, dan tie-break kode pos Excel), fallback otomatis ke **1 kecamatan yang sama** (`Kecamatan + Kota/Kab` atau kecamatan induk pemekaran seperti `TUAH MADANI → TAMPAN PEKANBARU`) bila kelurahan belum ada di daftar Mile, penolakan opsi beda kota/kabupaten, isolasi popper `.el-autocomplete-suggestion.alamat`, serta deteksi otomatis 1 hasil yang langsung dikunci Mile.
- Menyediakan **Userscript Firefox / Violentmonkey** (`/downloads/Mile-CN23-Helper.user.js` + `/downloads/xlsx.full.min.js`) dengan tombol melayang `CN23 · 0.2.17` dan logika antrean/form yang identik dengan ekstensi Chrome, ditautkan langsung di `/unduhan`.

## v26.73 — Akurasi wilayah luar kota CN23 lengkap + verifikasi AI DeepSeek

- Ekspor **CN23 gabungan.xlsx** untuk tujuan luar Kota Batam mewajibkan `recipient_village`, `recipient_district`, `recipient_city`, `recipient_province`, dan `recipient_postcode` terisi lengkap tanpa kolom kosong.
- Memperkuat matcher nasional (`postcode-national.js`) dengan normalisasi 248 nama kecamatan ber-kurung (seperti `KUOK`), ekspansi singkatan (`TJG`, `KP`, `INHIL`, `INHU`, `ROHIL`, `ROHUL`, `KUANSING`, `KEPRI`), pemekaran `TUAH MADANI`, peringkat ejaan terdekat (fuzzy Levenshtein) untuk typo label, serta validasi silang hasil AI (`resolveAiRegion`) terhadap database 81.248 baris.
- Menambahkan verifikasi dan pelengkapan wilayah luar kota otomatis memakai **DeepSeek V4.1 Flash** (fallback `deepseek-v4.1-flash:fenrir`) di akhir proses PDF/Kamera serta otomatis sebelum ekspor bila masih ada baris yang belum lengkap, dengan pengaman anti-halusinasi pindah kota.

## v26.72 — Fallback DeepSeek V4.1 Flash Fenrir

- PDF, Beta, dan kamera memakai rute CosmosIn `deepseek-v4.1-flash:fenrir` sebagai satu-satunya fallback otomatis setelah `deepseek-v4.1-flash`.

## v26.71 — Fallback DeepSeek V4.1 Flash Abliterated

- OCR PDF, Beta, dan kamera memakai DeepSeek V4.1 Flash sebagai default dan DeepSeek V4.1 Flash Abliterated sebagai satu-satunya fallback otomatis.

## v26.70 — Default DeepSeek V4.1 Flash untuk OCR

- DeepSeek V4.1 Flash menjadi default untuk PDF, Beta, dan pemrosesan kamera, termasuk saat membuka kembali sesi lama. MiniMax M4 menjadi fallback otomatis.

## v26.69 — Default MiniMax M4 di seluruh alur OCR

- MiniMax M4 menjadi default PDF, Beta, capture/review kamera, serta pemulihan sesi lama. Fallback otomatis tetap DeepSeek V4.1 Flash. M3.1 Flash tetap tersedia manual.
- Menambahkan `minimax-m4` ke allowlist server dan kedua runtime, sesuai spesifikasi vision CosmosIn. Request gambar memakai instruksi JSON tanpa `temperature`, `response_format`, atau reasoning khusus.
- Harga M4 memakai tarif USD input/cache/output terpisah; pilihan lama tetap mengikuti snapshot harga November. Sumber spesifikasi dan harga disimpan pada `docs/minimax-m4-20261210.*`. URL aset diperbarui agar default lama tidak tertahan cache.

## v26.68 — Helper 0.2.16: perbaikan pemilihan Service PKH-POS REGULER

- Mengembalikan pemilihan autocomplete layanan (`#service`), HS Code, dan Negara Asal agar selalu membaca daftar pilihan yang tampil (`PKH-POS REGULER / SLA : 3`) meskipun atribut `aria-owns` Element UI tidak memiliki elemen target `id` di DOM, sekaligus mempertahankan isolasi ketat dropdown wilayah tujuan dari saran Nama Penerima.

## v26.67 — Helper 0.2.15: isolasi pilihan wilayah dari saran Nama Penerima

- Mengikat pembacaan dropdown autocomplete ke `aria-owns` / `aria-controls` pada input maupun wrapper `.el-autocomplete` agar ekstensi hanya memilih hasil paling atas milik kolom Kelurahan / Kecamatan / Kota / Kode Pos (`#addressDetail`) dan tidak pernah mengklik saran buku alamat dari kolom Nama Penerima (`#namapenerima`).
- Menutup otomatis popup saran `#namapenerima` setelah pengisian, menyaring saran kontak telepon pada pencarian wilayah, serta menjaga nilai nama, telepon, dan alamat penerima tetap sesuai Excel hingga submit.
- Paket ZIP, allowlist unduhan publik, halaman `/unduhan`, dan panduan diperbarui ke 0.2.15 dengan regresi khusus saran `SAMSAT TANJUNGPINANG` pada `#namapenerima`.

## v26.66 — Helper 0.2.14: input Kelurahan + Kabupaten dan pilih paling atas

- Kolom tujuan CN23 (`#addressDetail`) sekarang diisi gabungan Kelurahan dan Kabupaten/Kota dari Excel (contoh `TEBING KARIMUN`), lalu otomatis mengklik pilihan paling atas pada daftar Mile tanpa berhenti akibat banyak pilihan atau perbedaan kode pos.
- Menambahkan perlindungan terhadap indikator loading dropdown dan fallback pencarian otomatis (`Kecamatan + Kabupaten`, `Kelurahan`, `Kabupaten + Kode Pos`, `Kode Pos`, `Kecamatan`, `Kabupaten`) jika pencarian pertama tidak memunculkan hasil di Mile.
- Paket ZIP, allowlist unduhan publik, halaman `/unduhan`, dan panduan diperbarui ke 0.2.14. Regresi mencakup `TEBING KARIMUN` dengan beberapa kode pos berbeda, `CITY POSTCODE` yang memiliki kelurahan, spinner loading, serta fallback otomatis saat pencarian pertama kosong.

## v26.65 — PKH untuk Pengadilan Negeri Batam

- Template LNMAPN01294A selalu memakai PKH (Pos Reguler) dengan subservice 898845 untuk ekspor Excel Batam. Antrean CN23 memakai kode layanan PKH.
- App, Beta, dan Review Kamera mengunci pilihan layanan. Batch kamera lama memakai PKH saat dimuat kembali.

## v26.64 — Default MiniMax dengan fallback DeepSeek

- Default PDF, Beta, dan kamera memakai `minimax-m3.1-flash`, dengan fallback otomatis ke `deepseek-v4.1-flash`. Kedua runtime dan pemulihan sesi kamera lama memakai konfigurasi yang sama; Gemini tetap dapat dipilih manual.
- PDF memakai profil MiniMax 15 halaman × 5 jalur yang sudah tersedia. Kamera tetap tujuh gambar × tujuh permintaan paralel; MiniMax dan DeepSeek memakai batas server 150 detik dan toleransi transport browser 15 detik.
- Pilihan default, panduan, metadata handoff Android untuk build berikutnya, dan URL aset diperbarui. Tes memeriksa fallback PDF/kamera, penghentian setelah DeepSeek gagal, kelompok lanjutan yang melewati MiniMax gagal, serta kompatibilitas Gemini manual.

## v26.63 — Model vision CosmosIn dan urutan harga

- Menyelaraskan pilihan app/Beta/review dan kedua runtime dengan 30 model chat vision dalam katalog resmi CosmosIn tanggal 15 November 2026. Menambah tujuh pilihan baru dan menghapus delapan alias yang tidak tercantum lagi; model generasi gambar dan model teks tidak masuk OCR.
- Pilihan diurutkan dari harga gabungan input/output termurah per 1 juta token, dengan harga Rupiah di setiap pilihan. Default Gemini 3.8 Flash dan fallback otomatis DeepSeek V4.1 Flash tetap berlaku.
- Snapshot sumber dan harga disimpan untuk audit. Tes memeriksa urutan, harga, katalog, pemilihan manual, dan payload gambar; URL aset serta versi gateway diperbarui agar katalog baru langsung dimuat.

## v26.62 — Migrasi endpoint CosmosIn

- Gateway AI memakai `https://api.cosmosin.io/v1/chat/completions` sesuai panduan provider. Secret `COSMOS_API_KEY` dan autentikasi Bearer tetap dipakai di server.
- Verifikasi katalog OCR memeriksa URL, metode POST, header autentikasi, serta payload gambar untuk seluruh model yang diizinkan.
- Versi gateway diperbarui agar deployment dapat dikonfirmasi melalui `/api/health`.

## v26.61 — Label sekolah Belakang Padang masuk CN23

- Nama sekolah yang menyebut Belakang Padang melengkapi hasil tujuan Batam yang belum memiliki kecamatan, tanpa mengganti alamat rinci atau kota lain. Perubahan nama penerima menghitung ulang tujuan.
- Menambahkan padanan alamat Jalan Raya Sekanak, Geranting, dan Jalan Kasu Barat ke wilayah database nasional; kode pos tetap berasal dari database yang tersedia.
- Ringkasan Log Kamera menghitung Belakang Padang sebagai CN23 meskipun kota administratifnya Batam.
- Regresi mencakup 21 label PDF pada app/beta/review, ekspor satu Excel CN23, dan validasi impor helper.

## v26.60 — Helper 0.2.13: pilih sumber pengirim

- Upload Excel dan Start menanyakan apakah pengirim korporat mengikuti Excel atau data pelanggan Mile. Tombol Batal mempertahankan antrean dan tidak memulai kiriman; pilihan aktif ditampilkan di panel dan berlaku untuk seluruh proses sampai diubah saat Start berikutnya.
- Pilihan Excel menghapus dan mengganti nama, nomor telepon, dan alamat pengirim setelah lookup pelanggan. Ketiga nilai diperiksa kembali sebelum hitung PDRI dan submit. Pilihan Mile mempertahankan hasil lookup; ritel tetap memakai Excel.
- Hasil lookup disimpan terpisah dan tidak lagi menimpa data pengirim asli pada antrean yang diimpor, sehingga retry dan pergantian sumber tetap memakai sumber Excel.
- Paket, unduhan publik, dan panduan diperbarui ke 0.2.13. Regresi mencakup pertanyaan upload/Start, kedua sumber, pembatalan, autofill terlambat, ketiga kolom, dan kelanjutan antarbaris.

## v26.59 — Helper 0.2.12: Belakang Padang masuk CN23

- Memperbaiki validasi ekstensi yang sebelumnya menolak seluruh kota Batam. Tujuan dengan kecamatan Belakang Padang atau kode pos kepulauannya diperbolehkan ke CN23, sesuai kebijakan aplikasi web. Kota dan kode pos asli dari Excel dipertahankan.
- Galang dan tujuan Batam lokal lainnya tetap memakai Excel lokal. Nama jalan/kompleks Belakang Padang tanpa kecamatan atau kode pos yang sesuai tidak melewati validasi.
- Paket ZIP, allowlist unduhan publik, dan panduan diperbarui ke 0.2.12. Excel yang sebelumnya ditolak dapat langsung di-upload setelah Reload ekstensi dan tab Mile.
- Regresi memeriksa validasi, upload panel, antrean worker, serta pengisian form korporat Belakang Padang/Kasu menggunakan kode pos/zona terkunci dari Mile.

## v26.58 — Pilihan manual model vision

- Menambah 26 model yang mendukung input gambar berdasarkan dokumentasi resmi: Claude tambahan, GPT, GLM Flash/FlashX/5V, Kimi, Qwen 3.8, MiniMax M3/M3.1, MiMo V2.6 Pro, dan Step 5 Preview. Katalog app, Beta, review, dan gateway berisi 31 model; audit sumber serta 14 alias yang tidak ditambahkan tersedia di `docs/vision-model-audit-20261028.md`.
- GPT memakai parameter completion/reasoning yang sesuai. Model manual lain memakai prompt JSON tanpa parameter sampling/structured output khusus provider; gambar tetap diteruskan.
- Fallback otomatis PDF/kamera tetap Gemini 3.8 Flash → DeepSeek V4.1 Flash dengan batas waktu 120/150 detik pada server. Katalog tambahan hanya melalui pilihan manual.
- Versi aset diperbarui dan regresi memeriksa seluruh katalog, parameter, tes gambar, serta fallback dua model. Dukungan rute aktual dapat diperiksa menggunakan Tes layanan AI; uji lokal memakai respons provider simulasi.

## v26.57 — DeepSeek V4.1 Flash sebagai fallback otomatis

- DeepSeek V4.1 Flash tersedia di pilihan model app, Beta, review kamera, serta allowlist browser/gateway.
- Fallback otomatis kamera dan PDF ditetapkan Gemini 3.8 Flash → DeepSeek V4.1 Flash. Claude tetap dapat dipilih manual. Jika DeepSeek juga gagal, proses mempertahankan hasil/foto untuk dicoba ulang.
- DeepSeek mendapat batas server 150 detik dan browser 165 detik, termasuk toleransi transport. Default Gemini dan aturan zona kode pos tetap berlaku.
- Regresi mencakup pengiriman gambar, mode JSON DeepSeek, fallback/timeout dua model, serta kesamaan katalog halaman dan gateway. Versi aset diperbarui agar pilihan DeepSeek langsung dimuat setelah reload.

## v26.56 — Model OCR aktif, batas waktu lebih panjang, dan zona 294xx

- App, Beta, review kamera, dan gateway memakai katalog yang sama: Gemini 3.8 Flash, Claude Haiku 5.5, Claude Sonnet 5, dan Claude Opus 4.8. Default Gemini 3.8, fallback Haiku 5.5 lalu Sonnet 5. Gemini lama dan model yang dukungan gambar pada rutenya belum dapat dipastikan dikeluarkan.
- Batas server menjadi 120 detik untuk Gemini dan 150 detik untuk Claude, termasuk pembacaan respons lengkap. Browser memberi toleransi transport 15 detik. Retry kompatibilitas kamera tetap berbagi satu anggaran per model, dan pemulihan foto memakai model aktif.
- Request Claude mempertahankan gambar dan melepas parameter JSON mode/sampling khusus provider lain. Tes layanan membaca kode acak yang hanya ada pada gambar, lalu memeriksa jawaban JSON secara persis.
- Tambahan 29437 → 29400 dicatat sesuai konfirmasi operator. Kode 294xx yang belum memiliki padanan memakai zona 29400; padanan eksplisit seperti Galang 29664 tetap didahulukan. Kode di luar 294xx yang belum terdaftar tetap menahan ekspor.
- URL aset dan gateway diperbarui. Regresi mencakup katalog di tiga halaman, penolakan model lama sebelum ke provider, fallback tiga model, batas waktu/abort, tes OCR gambar, dan seluruh 100 kode 294xx.

## v26.55 — Padanan kode pos zona dan layanan kepulauan Batam

- Ekspor Excel mencocokkan kode pos asal dan tujuan secara persis ke 12.201 pasangan pada lampiran Mapping Padanan Kode Pos Zona.xlsx. Tambahan 29438 → 29400 dikonfirmasi operator. Kode zona alfanumerik seperti 28558B1 dipertahankan sebagai teks.
- Kode yang belum ada dalam referensi menahan seluruh unduhan agar tidak menghasilkan pasangan zona tebakan atau ekspor parsial. Zona Barang Pindah otomatis mengikuti kode pos, termasuk saat pengaturan lama masih menyimpan zona berbeda.
- Belakang Padang memakai antrean CN23 meskipun kota administratifnya Batam dan zonanya 29400. Galang tetap memakai Excel lokal Batam dengan zona referensi 29664. Berlaku pada app, beta, review, dan perhitungan ulang Log Kamera.
- URL aset, versi matcher, dan gateway diperbarui. Sumber, hash SHA-256, builder, serta konfirmasi tambahan disimpan agar mapping dapat dibangun ulang dan diperiksa.

## v26.54 — Kode subservice PN Batam mengikuti layanan

- Pelanggan LNMAPN01294A memakai kode subservice 898845 untuk PKH dan 897924 untuk PE.
- Kode tarif terkunci mengikuti layanan otomatis maupun pilihan manual di app, beta, dan review kamera. Ekspor Excel menetapkan ulang kode dari layanan yang dipilih, termasuk untuk batch lama.
- URL aset dan versi gateway diperbarui agar perubahan langsung dimuat setelah deploy.

## v26.53 — Helper 0.2.11: batas nama/alamat penerima CN23

- Nama penerima otomatis dibatasi 30 karakter dan alamat penerima 80 karakter ketika diisi ke Mile, atau lebih pendek bila maxlength kolom lebih kecil. Spasi berlebih dirapikan dan pasangan Unicode tidak dipisahkan.
- Berlaku untuk ritel, korporat, dan antrean lama. Data sumber lengkap dipertahankan untuk pencocokan tujuan; pengirim dan kolom lain tidak dipotong.
- Uji mencakup batas teks, maxlength yang lebih pendek, penerima panjang pada data kedua, dan kelanjutan otomatis sampai data ketiga dengan API Chrome 88/109. Tidak membuat transaksi produksi.
- ZIP dan panduan diperbarui ke 0.2.11. APK tetap 0.1.9.

## v26.52 — Foto gelap tetap terbaca dan Selesai langsung AI

- APK 0.1.9/code 10 menilai ketajaman setelah normalisasi kontras dan menerima foto terbaca yang gelap/sedikit kurang tajam. Penanda lama dinilai ulang; foto yang sangat tidak jelas tetap dapat diperiksa.
- Tombol Gambar tidak buram mengonfirmasi foto tanpa mengubah JPEG. Konfirmasi persisten dan melanjutkan AI bila proses sedang tertahan pada pemeriksaan foto; Ambil ulang tetap tersedia.
- Selesai menyimpan PDF otomatis, memberi notifikasi singkat, lalu langsung memulai AI. Dialog pilihan Proses AI dihapus.
- Kamera web/Android memakai Gemini 3.8 maksimal 35 detik lalu langsung DeepSeek 4.1 Flash, dengan timeout klien/gateway selaras dan retry kompatibilitas berbagi deadline. Model antara tidak dipakai pada fallback kamera.

## v26.51 — Riwayat batch Android dan PDF otomatis

- APK 0.1.8/code 9 menyimpan setiap batch selesai beserta seluruh gambar dan PDF di HP. Riwayat menampilkan tanggal, jumlah gambar, lihat gambar, buka/unduh PDF, serta Proses AI untuk batch terpilih tanpa mengganggu draft baru.
- Selesai capture otomatis membuat PDF, lalu menampilkan pop-up PDF tersimpan / Proses AI. Satu JPEG utuh per halaman, tanpa kompresi ulang; pembuatan PDF di worker dan tidak menambah pekerjaan shutter.
- Batch lama disimpan sebelum mulai batch baru. Penulisan atomik, PDF streaming 150 halaman, pemulihan hasil terpotong, dan penggantian PDF setelah retake diuji di Android.
- Salinan privat tidak memerlukan izin. Unduh ke Download/MileCamera memakai MediaStore pada Android 10+; izin storage dibatasi Android 8–9 dan hanya diminta saat unduh. Pembaruan, APK, source ZIP, dan panduan publik diperbarui bersama.

## v26.50 — Kamera, foto ulang wajib, update APK, dan filter hasil

- APK 0.1.7/code 8 mendeteksi blur pada worker setelah frame shutter dibekukan. Capture berurutan tetap tersedia; proses AI diblokir sampai foto yang ditandai diganti melalui Ambil ulang foto. Urutan batch dipertahankan, termasuk setelah aplikasi dibuka ulang. Draft lama diperiksa sebelum handoff.
- Pemeriksaan versi berjalan di background memakai endpoint publik tanpa cache. Versi baru memunculkan pesan update di beranda/login dan tautan APK resmi, tanpa memotong capture.
- Ringkasan Lokal Batam / Luar kota CN23 dapat diklik untuk melihat baris kelompok tersebut di web dan Android. Semua mengembalikan seluruh data; ekspor selalu mencakup seluruh batch dan perubahan berat/alamat tetap tersimpan.
- Menambahkan tes blur defocus/gerakan/noise/kontras rendah, retake persisten dan draft lama, update versi/URL/hash APK, serta filter dan ekspor kedua kelompok. Source ZIP dan panduan unduhan diperbarui ke 0.1.7.

## v26.49 — Konteks nama kompleks dan wilayah administratif

- Nama kota/provinsi di dalam nama perumahan, kompleks, gedung, atau ruko tidak langsung menjadi batas wilayah tujuan. Pemisah alamat, blok/nomor/tahap, dan penanda administratif dipakai untuk mengenali bagian nama; kota/provinsi yang sebenarnya di akhir tetap diprioritaskan.
- Alias desa yang hanya berupa angka atau ordinal I/II/III tidak mencocokkan tahap, blok, atau nomor rumah. Potongan nama yang saling bertumpang tindih di dalam nama kompleks juga tidak membentuk desa rekaan.
- Nama lengkap Tiban Riau Bertuah dicocokkan dengan Patam Lestari–Sekupang–Batam, berdasarkan [Pemko Batam](https://mediacenter.batam.go.id/2023/04/12/jefridin-ajak-masyarakat-terus-dukung-pembangunan-batam/) dan [Kemendikdasmen](https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/11003106). Kode pos 29427 mengikuti database nasional yang dipakai aplikasi; tidak menebak Tiban Baru/Lama hanya dari kata Tiban.
- Gemini yang sudah terhubung mendapat aturan konteks alamat pada ekstraksi dan audit. Flag luar Batam hasil AI mengikuti hasil validasi database pada mode nasional, tanpa permintaan API tambahan atau pemilihan wilayah oleh operator.
- Versi matcher dan URL modul diperbarui agar Log Kamera yang lama menghitung ulang hasil, ringkasan, dan Excel saat dimuat. Uji mencakup 136 kombinasi nama kompleks/provinsi, variasi tahap/ejaan, konflik kode pos, tujuan akhir yang sebenarnya di luar Batam, dan log Tiban yang sebelumnya tersimpan sebagai Indragiri Hulu.

## v26.48 — Nama wilayah utuh mengalahkan potongan nama kota

- Pencocokan lintas tingkat wilayah memakai frasa lengkap per kemunculan. “Batu” di dalam Batu Aji, Batu Ampar, Batu Besar, Batu Licin, atau Batu Raja tidak dianggap sebagai Kota Batu. Penyebutan Kota Batu yang berdiri sendiri tetap dikenali.
- Ejaan gabung/pisah dari nama wilayah sumber didukung, termasuk BATUAJI, Batu Licin, dan Batu Bulan. Kecamatan lengkap yang memiliki satu kota induk dapat menentukan kota tanpa meminta operator memilih wilayah.
- Jika memakai default kota Batam, wilayah Batam yang sudah terbaca tetap memakai kode rinci. Artha Indah Batu Aji diproses sebagai Batam–Batu Aji 29438 dari database, bukan Batu Jawa Timur 65311 atau kode kota umum.
- Versi matcher dan URL modul diperbarui. Log Kamera lama, pilihan wilayah lama yang bertentangan, ringkasan kelompok, dan ekspor dihitung ulang memakai algoritma baru.
- Uji mencakup lebih dari 400 nama kecamatan nasional yang mengandung nama kota lain, variasi ejaan Batu, kota tujuan yang sebenarnya Batu, serta pemuatan/ekspor log Artha Indah lama.

## v26.47 — Tujuan otomatis dan koreksi wajib yang lebih tepat

- Alamat yang belum dapat dicocokkan dan tidak menyebut kota/provinsi memakai default Batam 29411 secara otomatis. Tampilan menandai hasil sebagai Default Batam tanpa mengarang kecamatan/kelurahan.
- Kecocokan rinci serta kode pos tercetak yang sesuai tetap dipertahankan. Konflik petunjuk diselesaikan di dalam batas kota/provinsi dari akhir alamat; kode pos tidak mengalahkan kecamatan/kelurahan yang jelas. Jakarta memakai kode dalam wilayahnya tanpa suffix kota umum.
- Log Kamera lama menghitung ulang hasil saat dimuat; default Batam masuk ke Excel lokal dalam ekspor campuran.
- Web dan halaman Periksa Hasil dalam APK tidak menampilkan “Tujuan perlu diperiksa” atau meminta pemilihan wilayah. CN23 maupun Campuran mengekspor kelompok lokal/luar kota yang berisi data otomatis dari satu tombol.
- Flag ragu AI, confidence rendah, nama perusahaan panjang, serta HP/referensi kosong tidak mewajibkan koreksi. Koreksi wajib hanya untuk teks PERLU DICEK, nama/alamat kosong atau nama tidak terbaca, dan berat tidak valid; log lama serta ringkasan server mengikuti aturan yang sama.

## v26.46 — Draft APK tidak langsung kedaluwarsa

- Batch dari APK bisa memakai tanggal awal draft beberapa hari sebelumnya. Penyimpanan web kini mencatat waktu simpan terbaru secara terpisah; cleanup tidak memakai umur capture untuk menghapus batch yang baru dikirim.
- Periksa Hasil memproses foto lokal yang masih tersedia tanpa menolak atau menghapusnya karena tanggal capture lama. APK 0.1.6 tetap didukung; foto dapat dikirim ulang lewat Proses AI tanpa capture ulang.
- Masa simpan hasil Log Kamera 72 jam dihitung sejak hasil terakhir disimpan, sehingga draft offline lama tetap tersedia setelah diproses.

## v26.45 — Satu tombol ekspor

- Periksa Hasil, app, dan beta memakai satu tombol Unduh Excel. Kiriman campuran menghasilkan Excel Batam dan antrean CN23 jika kedua kelompok berisi data; jika hanya satu kelompok, hanya satu Excel diunduh.
- Seluruh file disiapkan dan divalidasi sebelum unduhan pertama. Kelompok kosong tidak dibuat, dan klik berulang selama persiapan tidak menggandakan unduhan.

## v26.44 — Berat dokumen dan wilayah otomatis

- Kolom Kg berada setelah nomor urut, sebelum Nama. Dokumen dapat memakai berat di atas 1 kg; berat tersimpan dalam log dan mengikuti ekspor lokal/CN23.
- Helper 0.2.10 menerima berat positif dari Excel dan menunggu berat yang sama muncul di form Mile. Mendukung hasil kode pos kota tanpa kecamatan/kelurahan yang dikarang.
- Kota/kabupaten tanpa rincian memakai kode routing kota xx111/xxx11. Batam memakai 29411. Kecamatan dan kelurahan tetap diprioritaskan; Jakarta Raya tidak memakai default kota umum.
- Pemilih wilayah manual dihapus. Alamat dengan kota yang tidak unik atau informasi yang bertentangan tetap membutuhkan alamat yang cukup agar sistem tidak mengarang lokasi.

## v26.43 — Helper 0.2.9: Chrome 88 dan seterusnya

- Setelah rilis Chrome 109 (0.2.8) diterbitkan, batas instalasi diturunkan ke Chrome 88. Paket JavaScript yang sama mendukung 32-bit dan 64-bit.
- Memakai API callback dan ID aman yang tersedia pada Chrome 88. Tidak menunggu tab cetak; satu Start menjalankan seluruh antrean.
- Upload aktif setelah status panel selesai dimuat, sehingga pemilihan file tidak terlewat saat callback Chrome lama masih berjalan. Tombol dinonaktifkan sementara selama perintah diproses.
- Ekstensi terpasang diuji pada Chromium 88.0.4324.0 serta 109.0.5414.0 32-bit: satu upload dan satu Start sampai tiga kiriman PE selesai, dengan Cash, Invoice, dan CREDIT. Form lokal dipakai tanpa membuat transaksi produksi; Windows 7 tidak diuji langsung.
- ZIP terbaru dan petunjuk penggunaan diperbarui ke 0.2.9. Paket 0.2.8 tetap tersedia. Kemajuan antrean 0.2.5–0.2.8 dipertahankan.

## v26.42 — Helper 0.2.8: kompatibilitas Chrome lama

- Ekstensi mendukung Chrome 109 ke atas, termasuk Chrome 109 pada Windows 7 32-bit. Paket yang sama dipakai pada Chrome 32-bit dan 64-bit.
- Komunikasi, penyimpanan antrean, dan pembaruan tab memakai callback agar tetap menunggu respons pada API Chrome lama yang belum mengembalikan Promise.
- ID aman memiliki fallback `crypto.getRandomValues`. `setAccessLevel` dipanggil hanya bila tersedia. Alur antrean, pembayaran, PE, serta kemajuan versi 0.2.5–0.2.7 dipertahankan.
- Menambahkan uji API callback, error, UUID fallback, dan batch tiga kiriman PE pada profil API Chrome 88/109. ZIP dan halaman unduhan diperbarui ke 0.2.8. APK tetap 0.1.6.

## v26.41 — Helper 0.2.7: pesan selesai sementara dan uji PE

- Pesan hijau selesai otomatis hilang setelah 5 detik dan memiliki tombol tutup. Waktu tampil dihitung dari waktu antrean selesai, sehingga reload atau pesan ulang tidak memunculkan pemberitahuan lama. Penutupan disimpan tanpa menghapus kemajuan antrean.
- Menambahkan uji PE dari satu Start sampai tiga kiriman selesai: ritel Cash, korporat Invoice, lalu korporat CREDIT. Uji memeriksa layanan terpilih dan data setiap kiriman setelah form berganti; kode lain dengan awalan PE tidak ikut terpilih.
- Uji PE memakai simulasi DOM/service worker. Transaksi PE nyata belum diuji; sesi in-app browser pemeriksaan sudah kembali ke login.
- ZIP dan halaman Unduhan & Panduan diperbarui ke 0.2.7. Antrean 0.2.5/0.2.6 tetap tersimpan; APK tetap 0.1.6.

## v26.40 — Helper 0.2.6: ikuti kode Mile dan halaman Unduhan & Panduan

- Setelah wilayah tujuan cocok, kode pos dan kode zona yang dikunci Mile dipakai meskipun berbeda dari Excel. Aturan berlaku umum untuk seluruh kode; kandidat wilayah dengan satu kode pos Mile yang sama juga dapat dipilih meskipun kode itu berbeda dari Excel.
- Antrean 0.2.5 tetap tersimpan. Setelah pembaruan, Start mencoba kembali baris gagal tanpa mengulang baris selesai.
- Menambahkan tombol Unduhan & Panduan pada halaman login, app, beta, camera, dan review. Halaman publik /unduhan berisi APK 0.1.6, ekstensi 0.2.6, instalasi, penggunaan kamera dan CN23, pembaruan, Reset, serta pemisahan kiriman campuran.
- Uji mencakup beberapa selisih kode pos/zona pada ritel dan korporat, data kedua berbeda lalu data ketiga berjalan, pemulihan antrean sebelumnya, serta akses publik petunjuk dengan aset aplikasi tetap memerlukan login.

## v26.39 — Helper 0.2.5: lanjutkan ke form berikutnya tanpa pemeriksaan cetak

- Menghapus pembaca tab cetak, penantian hasil cetak, pesan kepastian, dan akses ke apiexpos dari ekstensi. Transaksi dilanjutkan saat Mile masuk ke daftar transaksi setelah Selesai, atau ketika form CN23 baru yang kosong telah terload.
- Status antrean berikutnya disimpan sebelum navigasi. Form baru ditunggu hingga seluruh kolom siap, termasuk referensi, dan panel dipulihkan setelah halaman dimuat ulang.
- Pembaruan membersihkan cache Excel dan catatan versi lama. Reset menghapus seluruh antrean; file yang sama boleh di-upload sebagai antrean baru.
- Uji gabungan tiga kiriman dari satu Start tanpa tab cetak: reload penuh, navigasi dalam dokumen yang sama, pesan kesiapan terlewat, dan form kedua sudah terload meski kejadian daftar transaksi terlewat. Saat submit, nama penerima, referensi, metode pembayaran, dan pengirim korporat diperiksa untuk tiap baris.

## v26.38 — Helper 0.2.4: biarkan resi selesai sebelum navigasi

- Halaman daftar transaksi tidak lagi dipaksa reload ketika transaksi aktif masih menunggu resi. Callback Mile yang membuka halaman cetak dapat selesai sebelum tab utama pindah ke form baru.
- Panel antrean dipulihkan otomatis setelah reload dan ditempelkan kembali ketika navigasi Vue mengganti isi halaman.
- Pengelola antrean dapat membaca ulang tab resi yang sudah terbuka apabila pesan awal pembaca resi terlewat. Status penantian resi/kolom ditampilkan pada panel.
- Pengujian meniru callback cetak yang bergantung pada dokumen asal, format Label Mile yang diamati, pesan resi terlewat, panel setelah reload, serta tiga transaksi dari satu Start.

## v26.37 — Helper 0.2.3: lanjutkan Excel yang sama setelah Reset

- Kiriman yang sudah ditekan Selesai tetapi resinya belum terbaca hanya dilewati pada baris tersebut; tidak lagi menolak seluruh Excel.
- Panel menampilkan nomor baris dan nama penerima yang dilewati. Start tetap tersedia untuk kiriman lain yang belum diproses.
- Pesan selesai menyebut kiriman yang dilewati. Resi terlambat memperbarui status kiriman lama tanpa mengganggu antrean baru.
- Uji mencakup Reset dan upload ulang Excel empat baris, satu kiriman tertahan, serta tiga kiriman berikutnya dari satu Start.

## v26.36 — Helper 0.2.2: antrean berulang dan Reset

- Panel hanya Upload Excel, Start/Jeda, dan Reset. Menu Unduh hasil & resi dihapus; versi panel mengikuti script.
- Script form hidup pada semua rute Mile, membedakan setiap form baru, melaporkan kesiapan form kosong setiap detik, dan menjawab probe setelah navigasi. Navigasi Vue tanpa injeksi ulang serta pesan kesiapan yang terlewat tidak menghentikan antrean berikutnya.
- Reset membatalkan proses lama dan mengizinkan Excel baru. ID berhasil tetap dicatat dan dilewati; ID yang sudah submit tetapi belum terverifikasi ditahan untuk mencegah kiriman ganda. Resi terlambat setelah reset masih bisa dikenali.
- Uji gabungan tiga kiriman menggunakan reload penuh dan navigasi dalam dokumen yang sama, dengan pesan kesiapan awal sengaja diabaikan. Uji Reset mencakup pengisian yang masih menunggu, Excel pengganti, riwayat sukses, dan resi terlambat.

## v26.35 — Pembayaran CN23 dan form berikutnya, shutter frame live

- Helper 0.2.1 membuka wrapper pembayaran dengan fokus dan percobaan ulang ketika klik awal diabaikan; dropdown Element UI yang pindah ke body tetap dikenali.
- Form baru ditunggu sampai seluruh kolom, termasuk ref_no, terlihat unik dan stabil. Sinyal kesiapan halaman yang sedang diisi tidak digunakan kembali untuk antrean berikutnya; sinyal terlambat dari dokumen lama diabaikan setelah redirect.
- Uji integrasi tiga kiriman menggabungkan script form, background, dan pembaca resi: satu Start, Cash/Invoice/CREDIT, Enter pelanggan, resi sebelum/sesudah redirect, kolom referensi terlambat, tiga submit tunggal, dan satu notifikasi selesai. Seluruh 43 uji web/ekstensi lulus.
- APK 0.1.6/code 7 membekukan frame live yang sudah diterima pada finger down, sebelum feedback. Kompresi/penyimpanan memakai salinan foto yang tetap; tidak lagi meminta sensor mengambil foto berikutnya. Galeri memakai resolusi JPEG penuh.
- Build release, lint, empat unit test buffer/stride/freshness, tiga instrumentation kamera, dan delapan instrumentation penyimpanan lulus. Sertifikat APK tetap sama. Emulator menguji perpindahan label segera setelah finger down; transaksi produksi di Chrome belum dilakukan.

## v26.34 — Antrean CN23 otomatis dan pemulihan foto, APK 0.1.5

- Ekstensi 0.2.0: Upload Excel + Start langsung pada tab Mile. Cash/Invoice/CREDIT dan Selesai otomatis.
- Korporat: Kode Pelanggan → Enter → tunggu pengirim muncul; pertahankan pengirim resmi dari Mile.
- Redirect transaction-list kembali ke form; antrean berikutnya berjalan setelah resi baru cocok, tanpa Start ulang. Notifikasi saat semua selesai.
- Kandidat kecamatan/kota/provinsi dengan kode pos sama dipilih otomatis. Kateman/Sungai Guntung → 29255. Field pencarian wilayah dihapus.
- Foto terlewat/kosong dibaca ulang per JPEG asli hingga dua putaran. Audit kosong tidak menghapus bacaan awal. Foto gagal disimpan dengan pesan nomor foto.
- APK 0.1.5/code 6, sertifikat sama, shutter cepat dipertahankan. Source dan panduan terbaru disertakan.

## v26.33 — Kode pos otomatis dan pemulihan kiriman luar Batam, APK 0.1.4

- Mencocokkan nama wilayah lengkap sebelum substring, sehingga Pulau Kijang tidak lagi bertabrakan dengan Pulau. Mengenali INHIL, INHU, dan KEPRI; kode pos pada contoh screenshot otomatis 29273. Konflik kode pos dan nama lokasi ganda tetap membutuhkan pemeriksaan.
- Alamat yang cocok langsung menampilkan kode pos tanpa kolom pencarian wilayah. Prompt AI mempertahankan seluruh baris wilayah penerima untuk pencocokan database.
- Menambahkan tombol Pisahkan lokal dan luar kota untuk batch lama dalam mode Lokal, tanpa menghapus atau menulis ulang alamat. Peringatan tidak lagi mengarahkan semua kiriman luar kota untuk dihapus.
- Batch baru APK 0.1.4 dan kamera web tanpa pilihan khusus mulai dengan Campuran. Draft lama mempertahankan mode dan foto. Capture cepat tetap dipakai, sertifikat rilis sama.
- Menguji pemulihan dan dua workbook terpisah pada DOM review/app/beta sebenarnya, selain regresi database dan normalisasi AI. APK release dan lint berhasil.

## v26.32 — Dokumen luar kota, batch campuran, APK 0.1.3, dan ekstensi CN23

- Menambahkan tujuan Lokal Batam, CN23 Dokumen Luar Kota, dan Campuran pada kamera/review/app/beta. Mode nasional mempertahankan alamat luar kota, memeriksa database kode pos nasional 81.248 baris, dan menahan alamat ambigu/bertentangan untuk pemeriksaan.
- Memisahkan Excel upload lokal dan Excel antrean CN23; preset dokumen mengikuti pengisian yang dicontohkan petugas. Log menampilkan Lokal Batam, Luar Kota Batam, serta Tujuan belum pasti.
- APK 0.1.3 mempertahankan capture cepat/ZSL dari source 0.1.2 pengguna, menyimpan pilihan tujuan dalam draft native, dan meneruskannya ke review web. Sertifikat sama dengan 0.1.1.
- Menyertakan ekstensi Chrome versi uji 0.1.0 untuk impor CN23, pengisian form, pembayaran, pencatatan resi, jeda, dan ekspor hasil. Status submit disimpan sebelum Selesai; hasil belum pasti tidak diulang otomatis. Korporat menunggu verifikasi pelanggan, Selesai otomatis opsional dan dibatasi biaya.
- Build/lint release berhasil; sepuluh tes kamera/storage dan lima tes login/sesi Android lulus di emulator. Validasi antrean dan simulasi DOM ekstensi lulus; uji satu transaksi lapangan pada Chrome terpasang tetap diperlukan sebelum batch.

## v26.31 — Kamera Gemini 7×7 dan fallback 30 detik

- Menetapkan default kamera Gemini 3.8 Flash, lalu fallback Gemini 3.1 Pro → Gemini 3.7 Flash → DeepSeek V4.1 Flash. Sesi tersimpan juga mulai dengan default baru.
- Menjalankan ekstraksi kamera dengan tujuh gambar per permintaan × maksimal tujuh jalur, termasuk menghapus pembatas internal lima jalur khusus kamera.
- Membatasi setiap model kamera hingga 30 detik di browser dan gateway, dengan sisa waktu yang dipakai bersama retry kompatibilitas. Timeout langsung mengalihkan kelompok ke fallback berikutnya.
- Memperbarui metadata kamera dan identitas cache rilis.

## v26.30 — Gemini reasoning medium dan profil 15×3

- Menetapkan `reasoning_effort: medium` untuk seluruh keluarga Gemini, termasuk model fallback dan pemakaian Gemini pada Camera Direct.
- Mengubah profil PDF Gemini menjadi 15 halaman per permintaan × 3 jalur paralel.
- Menambahkan retry kompatibilitas tanpa parameter reasoning hanya bila gateway secara eksplisit menolaknya, serta mencatat fallback tersebut pada telemetry kelompok.

## v26.29 — Jalur Gemini terukur dan request vision lebih ringan

- Mempertahankan tingkat thinking bawaan Gemini untuk menjaga akurasi, sambil membatasi ekstraksi Gemini PDF menjadi maksimal 10 halaman × 2 jalur.
- Mengubah kelompok kamera menjadi lima gambar × tiga jalur dan menjalankan audit selektif maksimal dua jalur.
- Menambahkan JSON schema untuk keluarga Gemini dengan retry kompatibilitas otomatis tanpa schema bila CosmosHub menolak parameter tersebut.
- Memastikan setiap gambar wajib menghasilkan tepat satu row dengan nomor halaman yang sama.
- Menyimpan timeline request, waktu upstream, status HTTP, request ID, dan fallback schema pada log kelompok untuk membuktikan overlap jalur dan membedakan latency browser dari provider.

## v26.28 — DeepSeek default dan batch kamera 7×3

- Menetapkan DeepSeek V4.1 Flash sebagai default kamera, dengan fallback berurutan ke Gemini 3.8 Flash lalu Gemini 3.1 Pro.
- Menaikkan ukuran kelompok menjadi tujuh gambar per permintaan dengan maksimal tiga jalur paralel.
- Menghapus pilihan model eksperimen dari halaman Camera dan mengeluarkan Kimi K3 dari allowlist gateway.
- Menyamakan metadata batch, status proses, dokumentasi, dan versi cache dengan konfigurasi baru.

## v26.27 — Pilihan model eksperimen kamera

- Menambahkan Kimi K3 dan Gemini 3.1 Pro sebagai pilihan di halaman Camera; Gemini 3.8 Flash tetap menjadi default.
- Menyimpan pilihan model dengan batch kamera dan mengizinkan keduanya melalui gateway.
- Mengalihkan Kimi K3 atau Gemini 3.1 Pro ke DeepSeek V4.1 Flash jika permintaan model eksperimen gagal.

## v26.26 — Kembali ke Gemini 3.8 dengan batch lima foto

- Mengembalikan Gemini 3.8 Flash sebagai model default kamera dan DeepSeek V4.1 Flash sebagai fallback langsung.
- Menaikkan jumlah foto menjadi lima per permintaan sambil mempertahankan tiga jalur paralel.
- Mengalihkan sesi GPT-6 Luna yang tersimpan ke Gemini 3.8 saat dicoba ulang.

## v26.25 — Sesi kamera lama memakai default baru

- Mengalihkan sesi foto tersimpan yang masih mencatat Gemini 3.8 ke GPT-6 Luna saat percobaan ulang, agar foto lama dapat langsung menguji model default baru.

## v26.24 — GPT-6 Luna untuk ekstraksi kamera

- Mengubah model default ekstraksi kamera ke `gpt-6-luna`.
- Menetapkan `deepseek-v4.1-flash` sebagai fallback langsung jika model utama gagal atau belum didukung CosmosHub.
- Menambahkan model utama ke allowlist browser dan gateway serta memperbarui model yang dicatat di log kamera.

## v26.23 — Batas tunggu AI kamera dan fallback HTTP 520

- Menggunakan empat gambar per permintaan dengan maksimal tiga jalur paralel; HTTP 429 atau 520 menurunkan sisa batch menjadi satu jalur.
- Menghentikan request Gemini kamera setelah 20 detik dan DeepSeek setelah 35 detik di gateway, sebelum batas tunggu browser.
- Mengaktifkan fallback kamera Gemini 3.8 → 3.7 → 3.6 → DeepSeek 4.1 Flash tanpa GLM, dan melewati model yang gagal untuk sisa batch.
- Memperlakukan HTTP 5xx, respons kosong, serta error dalam HTTP 200 sebagai kegagalan; menghapus request perbaikan JSON tambahan untuk kamera.
- Menyimpan hasil kelompok yang berhasil dan hasil awal bila audit gagal, dengan baris PERLU DICEK untuk foto tanpa hasil. Foto asli dipertahankan pada hasil parsial atau pembatalan.
- Menambahkan durasi upstream, status kegagalan, dan ID request ke log kelompok untuk diagnosis provider.

## v26.22 — Audit kamera hanya untuk keyakinan rendah

- Mengubah kamera menjadi empat gambar per permintaan dengan maksimal empat permintaan paralel.
- Membatasi audit otomatis ke foto tanpa hasil, nama/alamat yang hilang atau bertanda PERLU DICEK, serta skor keyakinan AI di bawah 0,65.
- Meminta skor keterbacaan nama/alamat pada ekstraksi pertama dan membedakan skor AI dari skor perkiraan untuk review pengguna.
- Menyerahkan keraguan ringan, field opsional, format nama, klasifikasi wilayah, dan beberapa baris per foto kepada pemeriksaan operator tanpa request audit tambahan.

## v26.21 — Kamera 3 gambar per permintaan, 4 paralel

- Mengubah jalur AI kamera menjadi kelompok tiga gambar dengan hingga empat permintaan paralel untuk uji latensi.
- Memperbarui petunjuk proses, metadata batch, dokumentasi, dan versi cache agar skema baru tampil konsisten.

## v26.20 — Shutter cepat dengan antrean JPEG

- Tap shutter langsung mengambil snapshot frame kamera; kompresi JPEG maksimal 720p/120 KB berjalan berurutan di background agar tap berikutnya tidak menunggu proses simpan.
- Shutter tetap aktif saat kompresi berjalan; antrean dibatasi 3 frame pada perangkat terbatas dan 5 pada perangkat lain untuk menjaga memori HP.
- Menampilkan jumlah foto yang masih diproses dan hanya menonaktifkan capture saat kamera belum aktif, galeri terbuka, batch difinalisasi, atau batas sesi tercapai.
- Memastikan antrean menjaga urutan foto termasuk saat retake, dan memungkinkan tap fokus tetap berfungsi ketika JPEG sedang diproses.
- Menghapus canvas output bersama agar setiap tap memiliki snapshot independen.

## v26.19 — Kamera 720p JPEG tanpa bingkai crop

- Menghapus bingkai panduan crop dan menyimpan seluruh frame kamera.
- Meminta stream kamera HD dan membatasi foto tersimpan sampai 921.600 piksel (setara maksimal 720p); foto baru selalu JPEG dan maksimal 120.000 byte.
- Mengatur zoom perangkat ke 1× hanya bila kamera mendukung rentang tersebut; tidak menambahkan zoom digital.
- Menghapus jalur foto native resolusi tinggi supaya resolusi dan format hasil tetap konsisten dengan stream 720p.
- Mempertahankan pembacaan JPEG/WebP pada draft lama, tetapi encoder foto baru tidak lagi menghasilkan WebP.

## v26.18 — Batas ukuran 120 KB per foto kamera

- Membatasi setiap foto baru yang tersimpan dan dikirim ke AI hingga maksimal 120.000 byte.
- Memprioritaskan WebP; JPEG tetap menjadi cadangan pada browser yang tidak mendukung WebP.
- Mempertahankan kualitas encoder dan mengecilkan resolusi secara bertahap hanya bila ukuran masih melebihi batas; resolusi tersimpan dicatat sesuai ukuran hasil sebenarnya.
- Menolak foto yang tidak bisa memenuhi batas tanpa membuat label sulit dibaca, dengan arahan untuk mendekatkan kamera dan mengambil ulang.
- Menaikkan versi aset dan Worker agar browser memuat encoder terbaru.

## v26.17 — Foto WebP resolusi tinggi, rotasi kontrol, dan preview tanpa zoom

- Memisahkan foto native resolusi tinggi (ImageCapture bila didukung) dari preview video agar preview tidak harus berjalan pada resolusi foto penuh.
- Meminta lebar dan tinggi preview sekaligus; tidak lagi membatasi hasil foto ke 1600/1440 piksel berdasarkan memori HP.
- Menyimpan detail asli hingga sisi panjang 4096 piksel, tanpa memperbesar sumber beresolusi rendah; WebP mulai 0,94 dan tidak di bawah 0,86, maksimal 2 MB per foto. JPEG kualitas tinggi menjadi fallback bila WebP tidak didukung atau tidak muat dalam budget.
- Memetakan foto native ke area panduan preview termasuk landscape dan perbedaan rasio sensor; memakai frame video jika foto native gagal, timeout, atau orientasinya tidak cocok.
- Menambah metadata resolusi sumber, jalur capture, format gambar, dan kualitas encoding pada draft lokal; ukuran aktual foto ditampilkan setelah capture.
- Mempertahankan WebP asli di jalur AI tanpa konversi ulang; foto/sesi JPEG lama sampai 5 × 4 MB tetap kompatibel dan di bawah batas gateway 28 MB setelah base64, tanpa R2.
- Memisahkan layer video dari kontrol yang diputar sensor: preview tidak diberi rotasi CSS tambahan saat portrait lock; crop dan foto tersimpan tetap mengikuti area panduan yang terlihat.
- Menolak hasil sangat kecil (sisi panjang di bawah 900 piksel) dengan pesan resolusi aktual, lalu mencoba meningkatkan stream cadangan tanpa memperbesar piksel buatan.
- Menampilkan seluruh bidang kamera dengan `object-fit: contain`, bukan zoom semu dari `cover`; panduan crop menyesuaikan area gambar nyata dan tidak mencakup letterbox. Zoom perangkat tetap meminta 1× bila didukung.

## v26.16 — Fullscreen landscape saat portrait dikunci

- Memutar seluruh tampilan fullscreen sesuai posisi fisik HP: preview, area crop, tombol Capture/Finish, toolbar, dan galeri hasil.
- Menyesuaikan ukuran tampilan landscape di dalam viewport portrait dan memenuhi layar tanpa ruang hitam.
- Menghitung crop dari bagian gambar yang benar-benar terlihat agar JPEG tersimpan sesuai bingkai preview.
- Menyesuaikan koordinat tap-focus, swipe galeri, dan safe area saat tampilan diputar.
- Mengizinkan accelerometer dan gyroscope pada respons route kamera di Worker; kebijakan server sebelumnya menimpa pengaturan sensor di `_headers`.

## v26.15 — Landscape fisik saat orientation lock aktif

- Membaca gravitasi dari sensor gerak perangkat untuk mengenali posisi fisik portrait atau landscape walaupun orientation lock HP tetap portrait.
- Memutar preview, area crop, dan hasil JPEG berdasarkan posisi fisik yang terdeteksi tanpa meminta browser mengubah kunci orientasi sistem.
- Memakai tiga sampel berurutan dan ambang gravitasi agar orientasi stabil, tidak berkedip, dan tidak membebani preview kamera.
- Meminta izin sensor dari klik Open Camera bila diwajibkan iOS, tanpa menahan pembukaan kamera pada Android atau HP lama.
- Mempertahankan deteksi viewport sebagai fallback pada perangkat yang tidak menyediakan atau menolak izin sensor.

## v26.14 — Upload PDF kembali tersedia

- Mengaktifkan kembali upload PDF pada halaman utama sebagai alternatif dari capture kamera HP.
- Memuat runtime AI PDF produksi dan PDF.js secara lazy agar tombol upload benar-benar memproses dokumen tanpa membebani pembukaan halaman.
- Menetapkan Gemini 3.8 Flash sebagai default PDF melalui jalur langsung tanpa R2, dengan fallback Gemini 3.7 lalu 3.6.
- Tetap menyediakan GLM, DeepSeek, Qwen, dan Claude sebagai pilihan manual tanpa mengubah default eksperimen DeepSeek di halaman beta.
- Menyamakan batas UI dengan validasi runtime: maksimal 80 MB dan 300 halaman per PDF.
- Memperbarui alur, status, dan empty state untuk mendukung kamera HP serta PDF tanpa mengurangi visibilitas tombol kamera.

## v26.13 — Kamera fokus, rotasi landscape, dan pemulihan AI

- Menjaga kamera pada mode autofocus `continuous` selama live preview aktif.
- Mengaktifkan kembali autofocus setelah track kamera aktif kembali, layar HP dibuka, orientasi berubah, tap-focus selesai, dan setiap capture tersimpan.
- Menggunakan retry singkat hanya pada peristiwa kamera penting agar fokus tetap tajam tanpa polling yang dapat menyebabkan preview berdenyut atau lag.
- Memutar preview dan hasil capture ketika HP landscape tetapi track Android masih mengirim frame portrait.
- Menampilkan bingkai crop tetap yang menyesuaikan orientasi dan hanya menyimpan area label di dalamnya, tanpa deteksi otomatis atau gerakan bingkai.
- Membatasi setiap model kamera maksimal 35 detik dan satu percobaan sebelum fallback agar proses tidak diam 2–3 menit.
- Menetapkan fallback kamera Gemini 3.8 → Gemini 3.7 → GLM 5.3 FlashX serta menghapus parameter OpenAI opsional pada payload Gemini.

## v26.12 — AI lebih cepat, sesi tahan layar mati, dan tap focus

- Mengecilkan payload capture menjadi maksimal 2 MB per foto dengan sisi panjang 1600 px (1440 px untuk HP terbatas), tanpa mengubah urutan maupun jumlah foto.
- Membatasi payload mentah setiap kelompok AI menjadi 8 MB agar request tidak berulang karena timeout 75 detik.
- Mempertahankan `cameraSession` dan JPEG di IndexedDB sampai AI benar-benar menghasilkan data, sehingga sesi dapat dilanjutkan setelah tab dimuat ulang tanpa foto ulang.
- Menahan layar tetap aktif selama AI bekerja dan meminta wake lock kembali ketika halaman kembali terlihat.
- Mengaktifkan autofocus kontinu sejak kamera dibuka serta tap-to-focus pada `pointerdown` agar respons fokus terasa lebih cepat.
- Menyinkronkan ulang rasio preview setelah rotasi Android dan menyesuaikan kontrol fullscreen otomatis untuk mode portrait maupun landscape.

## v26.11 — Capture seluruh area kamera

- Menghapus area crop, kotak panduan hijau, dan status crop dari preview maupun fullscreen.
- Menyimpan seluruh frame kamera tanpa pemotongan agar label atau alamat tidak terpotong.
- Menghapus perhitungan koordinat crop serta metadata deteksi yang tidak lagi diperlukan.
- Mempertahankan batas resolusi 1600–2000 px dan kompresi adaptif agar full-frame tetap ringan dikirim ke AI.
- Menampilkan thumbnail dengan `contain` supaya seluruh hasil capture terlihat saat pemeriksaan.

## v26.10 — Open Camera langsung fullscreen

- Memindahkan pemicu fullscreen ke awal event klik Open Camera, sebelum operasi asynchronous apa pun.
- Memastikan native fullscreen tetap memiliki user activation pada Chrome Android, dengan CSS fullscreen sebagai fallback.
- Tetap menyediakan aksi ketuk preview untuk kembali ke fullscreen setelah operator keluar dari mode capture.

## v26.09 — Halaman kamera fokus ke operator

- Merombak alur halaman kamera menjadi tiga tindakan utama: Open Camera, ketuk preview untuk fullscreen, lalu Capture.
- Menampilkan isian nama perangkat hanya pada penggunaan pertama; setelah tersimpan di HP, kolom tidak muncul lagi.
- Menghapus pilihan model AI dari UI dan menetapkan Gemini 3.8 Flash secara internal dengan fallback yang sudah ada.
- Menghapus pilihan perangkat kamera dan selalu memprioritaskan kamera belakang secara otomatis.
- Menjadikan Open Camera sebagai CTA besar serta membuat seluruh live preview dapat diketuk untuk masuk fullscreen.
- Menyembunyikan tombol Capture halaman sampai kamera benar-benar aktif.

## v26.08 — Preview kamera normal tanpa zoom

- Menampilkan seluruh bidang pandang kamera dengan `object-fit: contain`, termasuk ketika fullscreen.
- Menghapus pemaksaan rasio 3:4/4:3 agar browser tidak melakukan crop digital pada feed kamera.
- Meminta tingkat zoom normal `1×` pada perangkat yang mendukung kontrol zoom.
- Menyesuaikan posisi kotak crop tetap terhadap area video yang sebenarnya saat muncul letterbox.

## v26.07 — Crop area tetap tanpa auto-crop

- Menghapus auto-crop dan seluruh analisis deteksi tepi/background dari alur kamera.
- Menetapkan kotak panduan hijau sebagai satu-satunya area crop agar bingkai tidak bergerak atau salah memilih objek.
- Mengurangi beban CPU di HP lama karena tidak ada lagi analisis frame berkala saat preview aktif.
- Memperbaiki metadata resolusi hasil capture agar menyimpan ukuran output sebenarnya, bukan ukuran canvas setelah dibersihkan.

## v26.06 — Kamera lebih ringan untuk HP lama

- Membuka kamera tanpa menunggu konfigurasi fokus, enumerasi perangkat, atau wake lock selesai.
- Membatasi preview ke profil 24–30 FPS dan menurunkan beban analisis autocrop lebih dari separuh pada HP terbatas.
- Menggunakan hasil deteksi terbaru saat Capture dan menggambar crop langsung dari video tanpa canvas foto penuh perantara.
- Memberikan flash, suara, getar, dan status segera sebelum encoding JPEG berjalan.
- Menunda, menggabungkan, dan menjalankan penyimpanan draft saat browser idle agar IndexedDB tidak mengganggu capture berikutnya.
- Menghaluskan perpindahan kotak autocrop dengan animasi 280 ms tanpa mengubah koordinat crop sebenarnya.
- Menghapus bayangan masking autocrop berukuran sangat besar dan efek blur pada profil HP terbatas agar preview tetap lancar.

## v26.05 — Autocrop label lebih tahan objek pengganggu

- Memprioritaskan bidang label yang terang dan netral dibanding objek besar berwarna dengan kontras tinggi.
- Menolak kandidat crop kecil yang menempel pada dua sisi sudut frame, seperti botol atau benda di kiri atas kamera.
- Menambahkan regression test portrait dengan objek biru besar dan label alamat kecil pada sampul.

## v26.04 — Footer konsisten dan kontrol capture lebih nyaman

- Menyamakan struktur, isi, warna, dan interaksi footer `/camera` serta `/review` dengan halaman utama.
- Menambahkan perilaku responsif footer pada layar HP agar brand dan kredit pembuat tetap terbaca tanpa berdesakan.
- Membersihkan karakter rusak pada antarmuka kamera, termasuk pemisah, tanda baca, dan ikon fullscreen.
- Memperbesar dominasi tombol Capture pada mode fullscreen dan mengecilkan tombol Finish di ujung kanan bawah.

## v26.03 — Kamera HP menjadi aksi utama

- Menghapus kartu “Coba versi Beta” dari halaman utama tanpa mengganggu kompatibilitas rute Beta.
- Memusatkan hero dan CTA pada pengambilan foto sampul atau label alamat menggunakan kamera HP.
- Memperjelas bahwa hasil foto dapat diperiksa sebelum diproses menjadi workbook Mile App.
- Menyembunyikan panel unggah lama dan menghentikan pemuatan runtime PDF pada halaman utama agar pengalaman serta waktu muat fokus pada alur kamera.

## v26.02 — Pencarian template pelanggan

- Menambahkan Bank BRI Nagoya, PT FIF Group, PT Megacentral Finance Cab Batam, PT Mandiri Utama Finance, PT Astra Sedaya Finance, Rumah Sakit Graha Hermine Batam, dan memperbarui OJK Batam.
- Mengganti dropdown template pelanggan dengan pemilih yang bisa dicari berdasarkan nama, ID, tarif, atau layanan; pada HP tampil sebagai panel bawah yang mudah disentuh.
- Mengunci Tarif Publish tetap kosong, serta mengunci tarif `884916` dan layanan `PKH` untuk PT Mandiri Utama Finance.
- Mewajibkan No Surat/No Ref untuk OJK Batam dan memakainya sebagai Nama Pengirim saat ekspor.
- Menyinkronkan ulang batch kamera setelah template atau hasil review diubah, sehingga pilihan terbaru tetap sama ketika batch dimuat ke Desktop.

## v26.01 — Sinkronisasi wajib review AI ke Desktop

- Memetakan `aiReviewFields` dari hasil AI ke kolom Desktop sehingga Nama, Alamat, No. HP, dan REF/SURAT yang meragukan tetap terlihat setelah tombol Muat ke Desktop.
- Menjaga kompatibilitas batch lama yang hanya memiliki `needsVerification` dengan peringatan aman pada field utama, tanpa diam-diam menganggap baris bersih.
- Mengunci ekspor sampai setiap field sudah diperbaiki atau dikonfirmasi operator; teks literal “PERLU DICEK” tetap wajib diubah.
- Menampilkan alasan, sumber foto/halaman, jumlah baris perlu dicek, dan jumlah kolom perlu dicek secara terpisah.

## v26.00 — Galeri capture mobile dan Review lebih cepat

- Menambahkan galeri hasil capture di dalam mode fullscreen dengan navigasi berurutan, swipe, hapus, foto ulang pada urutan yang sama, dan kembali melanjutkan capture.
- Menyimpan draft capture otomatis di IndexedDB dan memulihkan sesi yang belum selesai setelah halaman dimuat ulang.
- Menggunakan thumbnail ringan untuk daftar hasil, menampilkan peringatan foto buram/gelap, serta memperbaiki pemilih kamera perangkat.
- Mengurangi JavaScript awal halaman Review sekitar 1,17 MB mentah dengan memuat PDF.js hanya untuk sesi PDF lama dan SheetJS hanya saat ekspor.
- Menambahkan audit AI selektif untuk foto meragukan tanpa mengulang foto yang bersih serta rincian waktu per kelompok AI pada Log Kamera.

## v25.15 — Log Kamera lebih lengkap

- Menampilkan identitas batch dan perangkat, waktu capture/proses, model serta skema AI, dan masa kedaluwarsa.
- Menambahkan statistik foto, hasil, data bersih, perlu dicek, serta alamat luar Batam.
- Menampilkan template, pelanggan, layanan/tarif, jenis kiriman, asuransi, dan kecepatan per data.
- Menyimpan ringkasan proses pada log baru serta menurunkan ringkasan kualitas dari baris untuk log lama.

## v25.14 — Gemini 3.8 menjadi default kamera

- Mengubah model default `/camera` menjadi `gemini-3.8-flash`.
- Menetapkan fallback khusus kamera hanya ke `gemini-3.7-flash`; Gemini 3.6 tetap tersedia hanya pada rantai fallback `/beta`.
- Mempertahankan gelombang paralel 15 gambar sebagai tiga kelompok × lima dan jalur tanpa R2.

## v25.13 — Kamera 15 gambar dalam gelombang paralel 5×3

- Mengubah ekstraksi kamera dari satu request 15 gambar menjadi tiga request paralel berisi lima gambar.
- Urutan hasil tetap digabung berdasarkan nomor halaman dan default tetap GLM 5.3 FlashX tanpa R2.
- Ketika provider mengembalikan HTTP 429, jumlah jalur aktif diturunkan dan retry diberi jeda bertahap untuk mencegah retry serentak.

## v25.12 — Kamera langsung memakai JPEG tanpa putaran PDF

- Finish Capture menyimpan blob JPEG hasil crop langsung ke IndexedDB tanpa membangun PDF.
- Halaman review mengirim JPEG kamera langsung ke AI dalam kelompok maksimal 15, tetap tanpa R2.
- JPEG asli dipertahankan selama ukuran batch aman; kompresi adaptif hanya dipakai untuk mencegah payload melewati batas gateway.
- Sesi kamera lama berbentuk PDF tetap dapat diproses melalui jalur kompatibilitas.

## v25.11 — Proses AI kamera kembali terlihat

- Memperbaiki ketidaksesuaian ID modal antara halaman `/review` dan runtime AI yang membuat pemrosesan setelah Finish Capture berjalan tanpa overlay progres yang terlihat.
- Menampilkan tahap proses, waktu berjalan, progres render/upload, jumlah halaman dan batch, status koneksi, serta aktivitas AI secara langsung.
- Menambahkan tes kontrak DOM untuk seluruh elemen progres yang digunakan runtime AI.

## v25.10 — Kamera Direct AI, batch 15 gambar

- Mengunci jalur `/camera` dan `/review` ke pengiriman gambar base64 langsung melalui Secure Gateway tanpa upload, referensi, atau cleanup R2.
- Menetapkan `glm-5.3-flashx` sebagai model default kamera dan memastikan keluarga GLM (`glm-5.3`, `glm-5.3-flashx`, `glm-5.3-flash`) tersedia.
- Menambahkan pilihan `gemini-3.8-flash` dan `gemini-3.7-flash` pada halaman kamera.
- Mengirim maksimal 15 gambar dalam satu request AI dan membatasi satu request kamera aktif pada satu waktu untuk menjaga stabilitas serta urutan hasil.
- Menambahkan tes regresi khusus model kamera, ukuran batch, mode jaringan, payload multimodal 15 gambar, dan bypass R2.

## v16.42 — Feedback capture lengkap dan kontrol fullscreen finish

- Menambahkan suara klik shutter instan menggunakan Web Audio API tanpa download aset tambahan.
- Menambahkan animasi kilat visual layar (flash overlay) dan notifikasi HUD mengambang langsung di layar bidik kamera (`cameraStage`) agar terlihat jelas di mode fullscreen.
- Menambahkan getaran ganda haptic feedback saat capture berhasil diambil di HP.
- Menambahkan tombol **Finish Capture** di toolbar kontrol mode fullscreen agar operator dapat menyelesaikan batch secara langsung tanpa harus keluar fullscreen.
- Memperbaiki bug status `captureBusy` yang menyebabkan tombol Finish Capturing terkunci disabled setelah foto tersimpan di daftar tangkapan.
- Memperbarui evaluasi tombol penyelesaian batch di blok pembersihan sehingga tombol selalu aktif saat batch berisi minimal 1 gambar.

## v16.41 — Fullscreen capture tanpa validasi yang memblokir

- Mengubah **Open Camera** agar langsung membuat sesi, membuka preview fullscreen, dan mengaktifkan tombol Capture tanpa langkah Start Capture Session.
- Menambahkan kontrol Capture dan jumlah gambar di dalam fullscreen, serta tombol keluar untuk meninjau batch dan menekan Finish Capturing.
- Menyesuaikan preview dan koordinat crop terhadap area video sebenarnya pada posisi HP portrait maupun landscape.
- Mengubah pemeriksaan resolusi, blur, dan brightness menjadi metadata non-blocking; setiap capture tetap masuk dan dapat diperiksa atau dihapus operator.
- Menggunakan area panduan tetap sebagai fallback crop ketika confidence auto crop rendah, tanpa meminta operator mengulang foto.

## v16.40 — Mobile camera batch capture

- Menambahkan halaman terlindungi `/camera` yang memakai kamera belakang HP Android langsung melalui `navigator.mediaDevices.getUserMedia()`.
- Menambahkan sesi capture batch dengan session ID, capture ID, timestamp, nomor urut, preview, hapus hasil, dan tombol Finish Capturing.
- Menjalankan auto crop ringan di browser untuk membuang background meja serta menolak deteksi ber-confidence rendah.
- Menolak foto yang buram, terlalu gelap/terang, atau memiliki resolusi crop terlalu kecil sebelum foto masuk batch.
- Mengemas hasil crop menjadi PDF lokal dan meneruskannya ke pipeline yang sudah ada: `/app` untuk pemrosesan standar atau `/beta` untuk R2 + DeepSeek 4.1.
- Menyimpan batch sementara di IndexedDB dan menghapusnya setelah pemrosesan selesai; credential dan secret tetap hanya berada di Cloudflare.
- Mengizinkan permission camera hanya pada route `/camera`, sedangkan route lainnya tetap memakai kebijakan `camera=()`.

## Hotfix 2026-09-24 — Kode pos Bengkong Sadai

- Mengoreksi kode pos lama `29457` menjadi `29426` ketika alamat menunjukkan Kelurahan Sadai, Kecamatan Bengkong.
- Menerapkan koreksi pada pipeline PDF utama dan Beta serta mengganti identitas cache `app-core.js` agar perbaikan langsung dimuat setelah deployment.

## v16.39 — DeepSeek R2 URL sebagai default Beta

- Menjadikan `deepseek-v4.1-flash` sebagai model default khusus `/beta`.
- Memastikan halaman Beta selalu mengirim gambar ke DeepSeek sebagai URL R2 sementara, tanpa fallback base64 ketika unggahan R2 gagal.
- Mempertahankan 15 halaman × 5 jalur, render lokal maksimal dua gambar, serta Gemini 3.8 → 3.7 → 3.6 sebagai pilihan dan fallback terpisah.

## v16.38 — Fallback Gemini bertingkat

- Mengubah fallback otomatis pada versi utama dan Beta menjadi Gemini 3.8 Flash → Gemini 3.7 Flash → Gemini 3.6 Flash.
- Memastikan gangguan Gemini 3.7 Flash diteruskan ke Gemini 3.6 Flash tanpa memakai Qwen.
- Mempertahankan Qwen sebagai pilihan eksperimen manual, bukan fallback otomatis.
- Mencatat seluruh model yang benar-benar dipakai dalam metrik pemrosesan.
- Menambahkan `deepseek-v4.1-flash` sebagai pilihan eksperimen Beta yang menerima tautan gambar R2 sementara, tanpa mengubah model default.

## v16.37 beta — Turbo langsung 15 × 5

- Menghapus antrean upload R2 per halaman dari jalur normal; JPEG ringan dikirim langsung ke Gemini 3.8 Flash.
- Meningkatkan kelompok ekstraksi menjadi 15 halaman × 5 jalur sambil mempertahankan render lokal maksimal dua halaman agar PC lawas tetap responsif.
- Menurunkan tahap pertama menjadi 1150 px dengan kualitas JPEG 72% dan menonaktifkan audit kedua pada preset Turbo.
- Mempertahankan R2 sebagai mode pemulihan pada profil Hemat data dan Qwen 3.7 Flash hanya sebagai fallback kelompok yang gagal.
- Memperbarui tes koneksi agar menguji jalur yang benar-benar dipilih pengguna.

## v16.36 beta — Jembatan R2 langsung ke Gemini

- Mempertahankan R2 sebagai penyangga gambar, tetapi menghentikan pengiriman URL R2 langsung ke Gemini.
- Menambahkan jembatan pada Cloudflare Worker yang memvalidasi referensi berdasarkan sesi, mengambil JPEG dari R2, lalu menyisipkan base64 ke permintaan CosmosHub.
- Mengubah preset cepat menjadi 6 halaman × 3 jalur AI, sementara render browser tetap maksimal dua halaman bersamaan.
- Membatasi jembatan maksimal delapan gambar dan 8 MB data JPEG mentah per permintaan agar penggunaan memori Worker tetap terkendali.
- Mengubah tes layanan Beta agar benar-benar mengunggah dan membaca satu gambar melalui R2, Worker, dan model yang dipilih.
- Mempertahankan fallback base64 per halaman jika upload R2 gagal serta fallback Qwen hanya untuk kelompok yang gagal setelah retry Gemini.

## v16.35 beta — Pipeline adaptif untuk PC lama

- Menurunkan render Beta menjadi maksimal dua halaman bersamaan pada resolusi awal 1600 px/JPEG 79%.
- Mengganti preset berat 15 × 5 menjadi kelompok 10 halaman dengan dua jalur awal dan maksimum tiga jalur setelah respons Gemini pertama berhasil.
- Membatasi waktu tunggu Gemini per permintaan menjadi 75 detik dan mencoba gangguan provider sekali lagi setelah 0,5 detik.
- Mengubah fallback Qwen menjadi per kelompok; kegagalan satu kelompok tidak lagi memindahkan seluruh sisa PDF dari Gemini.
- Mencoba ulang upload R2 satu kali dan memakai base64 hanya untuk halaman yang tetap gagal, tanpa mematikan R2 untuk seluruh pekerjaan.
- Menunda audit selektif sampai ekstraksi awal selesai dan menjalankannya satu jalur agar tidak berebut kapasitas AI.
- Menampilkan model, rentang halaman, tahap, dan waktu berjalan untuk setiap jalur aktif serta memperkaya metrik tanpa menyimpan isi dokumen.

## v16.34 beta — Render tiga halaman

- Menaikkan pool render khusus `/beta` dari satu menjadi maksimal tiga halaman bersamaan agar penyiapan gambar lebih cepat.
- Mempertahankan kelompok 15 halaman × 5 jalur AI, Gemini 3.8 Flash sebagai default, dan Qwen 3.7 Flash sebagai fallback otomatis.
- Tidak mengubah pipeline PDF pada versi utama `mile.posnew.com`.

## v16.33 — Gemini 3.8 default dan Beta klasik dipulihkan

- Menjadikan Gemini 3.8 Flash sebagai model default pada `/beta` dan versi utama `mile.posnew.com`.
- Mengembalikan Beta ke render satu halaman pada satu waktu dengan preset 15 halaman × 5 jalur AI.
- Mengaktifkan kembali fallback otomatis dari Gemini 3.8 Flash ke Qwen 3.7 Flash pada Beta; fallback versi utama tetap aktif.
- Tetap menghapus pemeriksaan AI awal sehingga render halaman langsung dimulai dan proses tidak berhenti di tahap menyiapkan jalur ringan.
- Mempertahankan deteksi LAN yang aman serta batas upload 15 detik agar gangguan tidak membuat tampilan diam tanpa progres.

## v16.32 beta — Beban AI dibatasi 8 × 2

- Mengubah preset dan profil normal menjadi 8 halaman per permintaan × maksimal 2 jalur AI.
- Mengunci batas runtime pada 8 × 2 serta menghapus pilihan 10/15 halaman dan 3/4 jalur dari Beta.
- Mengganti kunci konfigurasi sesi agar nilai 15 × 4 dari tab atau rilis lama tidak dapat aktif kembali.
- Membatasi beban aktif menjadi maksimal 16 gambar halaman pada AI dalam satu waktu.

## v16.31 beta — Retry Gemini seketika

- Menganggap waktu `reset after` dari provider sebagai perkiraan, bukan waktu tunggu wajib.
- Menggunakan jeda retry hanya 0,5 detik untuk setiap gangguan sementara, termasuk saat provider memberikan estimasi reset yang lebih lama.
- Tetap membatasi proses menjadi maksimal tiga percobaan tanpa beralih ke Qwen atau model lain.

## v16.30 beta — Menunggu slot Gemini secara otomatis

- Mengenali respons CosmosHub `No active credentials for provider: antigravity` sebagai gangguan sementara, bukan model yang hilang permanen.
- Membaca waktu `reset after` dari provider, menunggu sampai slot Gemini tersedia, lalu mencoba Gemini 3.7 Flash lagi tanpa beralih ke Qwen.
- Menampilkan hitung mundur selama provider mereset kredensial agar proses tidak terlihat diam atau macet.

## v16.29 beta — Gemini 3.7 Flash dikunci

- Mengunci seluruh permintaan AI Beta ke Gemini 3.7 Flash, termasuk permintaan ekstraksi, perbaikan JSON, dan verifikasi.
- Menghapus fallback otomatis ke Qwen maupun model lain dari runtime Beta.
- Mempertahankan maksimal tiga percobaan saat terjadi gangguan sementara, dengan semua retry tetap menggunakan Gemini 3.7 Flash.
- Menyederhanakan pilihan model pada tampilan Beta agar status model terkunci terlihat jelas.

## v16.28 beta — Beban AI lebih stabil

- Mengembalikan kelompok cepat dari 18 menjadi 15 halaman agar model vision lebih konsisten membaca seluruh halaman.
- Mengunci Beta maksimal 15 halaman × 4 jalur AI; opsi 18/20 halaman dan jalur kelima dihapus agar provider tidak menerima beban berlebihan.
- Mempertahankan optimasi render dua halaman, resolusi 1600 px, pengiriman R2, dan penghapusan pemeriksaan AI awal dari v16.27.
- Mengganti penyimpanan konfigurasi sesi agar nilai 18 × 5 dari rilis sebelumnya tidak terbawa pada tab lama setelah dimuat ulang.

## v16.27 beta — Pipeline cepat tanpa jeda pemeriksaan awal

- Menghapus permintaan AI pemeriksaan URL sebelum dokumen diproses; kesiapan jalur gambar sekarang diambil langsung dari health Secure Gateway sehingga progres halaman dimulai seketika.
- Menyiapkan maksimal dua halaman secara paralel dengan pool terbatas dan tetap membatasi AI hingga lima jalur agar PC lama tetap responsif.
- Mengubah preset cepat menjadi 18 halaman × 5 jalur sehingga PDF 90 halaman dapat diproses dalam satu gelombang AI, serta memperkecil gambar awal menjadi 1600 px/JPEG 79% untuk mengurangi waktu render dan upload.
- Memperpendek batas upload per gambar dari 90 detik menjadi 15 detik agar jalur cadangan segera digunakan bila R2 terganggu.

## v16.26 — Perbaikan deteksi koneksi LAN

- Menjadikan `navigator.onLine` sebagai petunjuk saja karena status browser/Windows dapat keliru pada komputer lama yang memakai LAN.
- Versi biasa dan beta sekarang tetap mencoba Secure Gateway serta memakai retry nyata, bukan berhenti tanpa batas menunggu status `online`.
- Mencegah status LAN yang keliru menurunkan profil normal menjadi 4 halaman × 1 jalur dan memperbarui pesan koneksi agar tidak menyatakan internet terputus sebelum server benar-benar dicoba.

## v16.25 — Tautan versi ringan untuk komputer lambat

- Menambahkan kartu ajakan di halaman utama yang mengarahkan pengguna komputer lama atau berspesifikasi rendah ke `/beta`.
- Memperjelas halaman beta sebagai versi ramah komputer lambat dengan mode ringan yang sedang aktif.
- Mengganti istilah teknis R2 pada tampilan pengguna dengan bahasa yang lebih sederhana tanpa mengubah pipeline R2 di belakang layar.

## v16.24 beta — Pipeline gambar sementara R2 untuk PC lawas

- Menambahkan eksperimen terisolasi di `/beta`; halaman produksi `/app` dan runtime stabilnya tidak diubah.
- Merender halaman PDF satu per satu langsung ke ukuran JPEG akhir agar beban CPU, RAM, dan jeda antarmuka lebih rendah pada komputer lawas.
- Tetap menjalankan ekstraksi AI hingga 5 jalur dengan kelompok 15 halaman, tetapi tidak lagi merender 5 kelompok secara bersamaan.
- Mengunggah JPEG secara berurutan ke R2 dan mengirim URL bertanda tangan yang ringan ke CosmosHub, sehingga Worker tidak perlu mem-parsing payload base64 berukuran besar.
- Menguji kemampuan CosmosHub membaca URL gambar secara otomatis untuk setiap model dan kembali ke JPEG base64 bila pengujian gagal.
- Menghapus gambar R2 setelah pemrosesan; lifecycle bucket satu hari menjadi pengaman bila tab/browser terputus.

## v16.23 — Fallback otomatis Gemini ke Qwen

- Gemini 3.7 Flash tetap menjadi model utama dan default.
- Jika Gemini 3.7 gagal karena timeout, rate limit, gangguan upstream, model tidak tersedia, atau respons JSON rusak setelah retry, proses otomatis dilanjutkan dengan Qwen 3.7 Flash.
- Peralihan model ditampilkan pada progres dan dicatat pada statistik pemrosesan. Error autentikasi atau izin tidak memicu fallback.

## v16.22 — Alternatif Qwen Vision yang lebih hemat

- Menambahkan Qwen 3.7 Plus sebagai eksperimen kualitas dan Qwen 3.7 Flash sebagai eksperimen hemat untuk ekstraksi PDF berbasis gambar.
- Mempertahankan Gemini 3.7 Flash sebagai default stabil serta profil Cepat 15 halaman × 5 jalur.
- Menambahkan kedua model Qwen ke allowlist browser dan Cloudflare gateway serta memperbarui identitas aset.

## v16.21 — Kembali ke Gemini 3.7 Flash sebagai default

- Mengembalikan Gemini 3.7 Flash sebagai default stabil setelah Gemini 3.8 Flash menunjukkan latensi tinggi, konsumsi output besar, dan retry berulang pada PDF panjang.
- Gemini 3.8 Flash tetap tersedia sebagai pilihan eksperimental dengan perbaikan kompatibilitas payload yang sudah diterapkan.
- Mempertahankan profil Cepat 15 halaman × 5 jalur dan memperbarui identitas aset agar rollback langsung diterima browser.

## v16.20 — Gemini 3.8 Flash default dan stabil

- Menghapus `temperature` dan `top_p` dari payload Gemini 3.8 Flash sesuai aturan API model terbaru.
- Membuat tes layanan AI memakai structured JSON yang sama dengan alur PDF agar kegagalan kompatibilitas terdeteksi sebelum pemrosesan.
- Menjadikan Gemini 3.8 Flash sebagai default dengan profil Cepat 15 halaman × 5 jalur, serta memperbarui identitas aset agar browser memuat runtime baru setelah deployment.

## v16.19 — Perihal surat dan pembersihan nama penerima

- Memprioritaskan nomor surat resmi setelah label `NOMOR`, `NOMOR SURAT`, `NO. SURAT`, atau `REF` sebagai nilai `REF/SURAT`.
- Menormalkan spasi OCR pada nomor resmi, misalnya `3166 /PAN.01.W32-U2/HK2. 4/VII/2026` menjadi `3166/PAN.01.W32-U2/HK2.4/VII/2026`.
- Mempertahankan nomor resmi terstruktur ketika zoom audit AI hanya melihat jenis/perihal surat dan tidak lagi melihat kepala surat.
- Memakai isi setelah label `PERIHAL`, `HAL`, atau `SUBJECT` sebagai fallback bila nomor surat resmi tidak tersedia; labelnya tidak ikut disimpan.
- Menambahkan contoh eksplisit agar `Surat Pemberitahuan (SP1)` serta `Penagihan dan Peringatan Terakhir` dapat masuk ke kolom `REF/SURAT`.
- Menghapus token kode/resi panjang campuran huruf-angka dari nama penerima melalui prompt AI dan pengaman lokal sebelum data masuk tabel maupun Excel.
- Menjamin `FAHRUDIN 0028C20250400784` disimpan sebagai `FAHRUDIN`.
- Mengganti bundle AI menjadi `ai-pdf-v16-19.js` dan identitas aset menjadi `20260819-16.19` untuk memutus cache immutable Cloudflare.

## v16.18 — Filter karakter ketat pada data Excel

- Menyaring seluruh nilai string tepat sebelum worksheet dibuat; hanya huruf, angka, spasi, serta `. / - ( )` yang diizinkan.
- Menghapus koma, garis bawah, tanda kutip, ampersand, simbol formula, emoji, dan karakter khusus lain dari data hasil ekspor.
- Memeriksa ulang setiap sel data setelah worksheet dibentuk dan membatalkan ekspor bila karakter terlarang masih ditemukan.
- Menerapkan perlindungan yang sama pada aplikasi utama dan halaman beta; header baku Mile App tetap dipertahankan.
- Mengganti bundle AI menjadi `ai-pdf-v16-18.js` dan identitas aset menjadi `20260819-16.18` untuk memutus cache lama.

## v16.16 — REF/SURAT sebagai pengirim PN Batam

- Menjadikan REF/SURAT setiap baris sebagai `origin_data_customer_name` khusus template Pengadilan Negeri Batam.
- Membatalkan ekspor PN Batam apabila ada REF/SURAT kosong.
- Mempertahankan sumber pengirim dari template/pengaturan awal untuk semua template lainnya.
- Mempertahankan tabel tanpa kolom Pengirim serta seluruh guard koreksi wajib v16.15.
- Mengganti bundle AI menjadi `ai-pdf-v16-16.js` dan identitas aset menjadi `20260816-16.16` untuk memutus cache lama.

## v16.15 — Koreksi wajib dan pengirim dari pengaturan awal

- Menghapus Pengirim dari tabel Periksa hasil dan selalu memakai nilai pengirim dari template atau pengaturan awal saat ekspor.
- Menghapus pemetaan pengirim pengganti dari impor spreadsheet.
- Mendeteksi `PERLU DICEK` walaupun menempel pada angka/huruf atau tidak memakai spasi.
- Mengunci ekspor memakai status koreksi pada data internal sehingga penanda tidak dapat lolos hanya karena tampilan tidak memperbarui hitungan.
- Mewajibkan alamat luar Kota Batam benar-benar diubah dan divalidasi sebagai wilayah Batam sebelum dapat disimpan; baris tujuan luar Batam tetap dapat dihapus.
- Mengganti bundle AI menjadi `ai-pdf-v16-15.js` dan identitas aset menjadi `20260816-16.15` untuk memutus cache lama.

## v16.14 — Scan-first dan Periksa hasil yang lebih ringkas

- Memperlakukan semua PDF sebagai hasil scan CamScanner dan melewati pembacaan text layer PDF sepenuhnya.
- Mempertahankan render gambar 1900 px pada pass pertama serta audit selektif hingga 2600 px untuk halaman yang hilang, ganda, atau meragukan.
- Mempertahankan Gemini 3.7 Flash serta default **15 halaman × 5 jalur**.
- Memindahkan Alamat tepat ke kanan Nama Penerima pada tabel Periksa hasil.
- Menyembunyikan Kode Pos dari tabel dan mengisinya otomatis melalui angka yang terbaca atau pemetaan alamat dua tingkat.
- Menyembunyikan Berat dan PxLxT untuk jenis kiriman Dokumen, sambil mempertahankan nilai baku ekspor 0,2 kg dan 10 × 10 × 10 cm.
- Mengganti bundle AI menjadi `ai-pdf-v16-14.js` dan identitas aset menjadi `20260816-16.14` untuk memutus cache lama.

## v16.13 — Smart Efficiency tanpa mengurangi default kecepatan

- Mempertahankan Gemini 3.7 Flash serta default **15 halaman × 5 jalur** pada profil Normal cepat.
- Mengutamakan text layer PDF yang lolos validasi dan memakai gambar 1900 px untuk pass pertama.
- Mengaudit ulang hanya halaman hilang, ganda, atau meragukan menggunakan gambar hingga 2600 px, lalu menggabungkan hasil per halaman agar baris bersih tidak berubah.
- Meringkas schema JSON, membatasi `raw_lines` pada bagian meragukan, serta menyesuaikan batas output token berdasarkan jumlah halaman.
- Memperbaiki JSON terpotong melalui permintaan teks ringan sebelum retry penuh dan memperpanjang jeda khusus rate limit 429.
- Mengganti bundle AI menjadi `ai-pdf-v16-13.js` dan identitas aset menjadi `20260815-16.13` untuk memutus cache lama.

## v16.12 — Default 15 halaman × 5 jalur

- Menjadikan profil koneksi **Normal cepat** sebagai default sehingga proses memakai preset 15 halaman × 5 jalur tanpa otomatis turun ke mode hemat data.
- Mempertahankan mode Otomatis dan Hemat data sebagai pilihan manual untuk kondisi koneksi yang benar-benar lambat.
- Mengganti storage key menjadi `mile-ai-config-v16-12` dan membersihkan konfigurasi lama agar default Auto/Hemat data tidak terbawa dari sesi sebelumnya.
- Mengganti bundle AI menjadi `ai-pdf-v16-12.js` dan identitas aset menjadi `20260815-16.12` agar rilis baru langsung dimuat setelah deployment.

## v16.11 — Gemini 3.7 Flash dan identitas cache baru

- Menambahkan `gemini-3.7-flash` pada allowlist browser dan Cloudflare Worker.
- Menjadikan Gemini 3.7 Flash sebagai model default untuk pemrosesan PDF.
- Mempertahankan Gemini 3.6 Flash sebagai pilihan fallback.
- Mengganti bundle AI menjadi `ai-pdf-v16-11.js`, serta mengganti versi aplikasi dan seluruh URL aset menjadi `20260815-16.11` agar browser dan Cloudflare mengambil berkas rilis baru setelah deployment.

## v16.10 — Template FINBSN dan cache deployment

- Mengganti template `INDTEMPO01294A` menjadi `FINBSN01294A` untuk Bank Syariah Nasional KC Batam.
- Mengunci nama pelanggan `BANK SYARIAH NASIONAL KC BATAM`, layanan `PKH`, tarif `915616`, dan jenis kiriman `DOKUMEN` dari konfigurasi preset sampai tahap ekspor.
- Menghapus pertanyaan khusus Bank Syariah Negara Cabang Batam beserta seluruh event dan logika tarif lamanya.
- Memvalidasi `customer_code` pada setiap baris dan setiap sel worksheet sebelum file Excel disimpan; ekspor dibatalkan bila ID kosong atau berubah.
- Mengubah HTML dan API menjadi `no-store`, memakai URL aset versi `20260813-16.10`, serta memberi cache panjang `immutable` hanya pada aset yang memiliki identitas versi.
- Menambahkan header `x-mile-app-version` untuk memeriksa versi yang sedang disajikan Cloudflare Pages.

## v16.9 — Koneksi lambat, progres aktual, dan pemulihan otomatis

- Menambahkan profil koneksi Auto, Internet tidak stabil, dan Internet stabil.
- Auto memakai batas konservatif bila browser tidak dapat membaca kualitas jaringan; mode hemat data membatasi 4 halaman × 1 jalur.
- Menambahkan progres pembacaan file lokal dan progres unggah aktual berbasis byte untuk setiap kelompok halaman.
- Menampilkan jumlah halaman siap, kelompok selesai, status koneksi, aktivitas terakhir, serta durasi nyata ketika AI masih bekerja.
- Menunggu internet kembali saat offline, retry otomatis hingga tiga kali, deteksi unggahan macet 45 detik, timeout browser 6 menit, dan timeout upstream gateway 5 menit.
- Menambahkan jeda render agar main thread sempat memperbarui tampilan dan tab tidak terlihat freeze.
- Mencegah timer penutup dari PDF sebelumnya menyembunyikan modal progres PDF berikutnya pada antrean multi-file.
- Memindahkan PDF.js dan SheetJS menjadi aset lokal yang dapat dicache privat oleh browser.
- Mempertahankan seluruh validasi template pelanggan dan guard ekspor dari v16.8.

## v16.8 — Proteksi ID Pelanggan & template INDTEMPO

- Memperbaiki bug ASTRA DAIHATSU MOTOR BATAM: `customer_code` sekarang selalu `INDASTRADAI01294A` saat ekspor.
- Semua template pelanggan preset kini memakai satu konfigurasi sebagai sumber `customer_code`; nilai tidak lagi bergantung pada input UI tersembunyi.
- Menambahkan fatal guard: ekspor korporat dibatalkan jika ada `customer_code` kosong atau tidak sesuai preset.
- Menambahkan template `INDTEMPO01294A`; Nama Pengirim wajib diisi.
- Menambahkan pilihan tarif khusus Bank Syariah Negara Cabang Batam: jika Ya, `connote_sub_service_code=915552`, `service_code=PKH`, dan `Jenis_Barang=DOKUMEN`.

## v16.7 — Template PT JACCS MPM Finance Indonesia

- Menambahkan template pelanggan `PT JACCS MPM FINANCE INDONESIA`.
- `customer_code` selalu `FINMPMJKT04120A`.
- `origin_data_customer_name` selalu `PT JACCS MPM FINANCE INDONESIA`.
- `connote_sub_service_code` selalu `868523`.
- `service_code` default `PKH`, tetapi mengikuti pilihan pengguna menjadi `PE` jika layanan PE dipilih.
- Nilai wajib JACCS MPM ditegakkan kembali saat ekspor agar tidak kosong atau tertimpa data sumber.

## v16.7 — Default 15 halaman, opsi 20 halaman

- Mempertahankan 5 jalur paralel sebagai default.
- Mengubah preset Cepat dari 10 menjadi 15 halaman per permintaan.
- Mempertahankan opsi 10 halaman sebagai pilihan stabil untuk dokumen sulit.
- Menambahkan opsi 20 halaman untuk dokumen bersih atau pengujian eksperimental.
- Menaikkan batas halaman per permintaan di JavaScript menjadi 20.
- Mengganti storage key agar konfigurasi 10 halaman dari v16.5 tidak terbawa.
- Mempertahankan stopwatch, statistik Google Sheets, autentikasi, validasi luar Batam, dan seluruh fitur v16.5.

## v16.5 — Lima jalur sebagai default

- Menghapus pilihan 6 jalur dan preset Turbo.
- Menetapkan 5 jalur paralel sebagai default baru.
- Preset Cepat sekarang memakai 10 halaman per permintaan, 5 jalur, dan audit adaptif.
- Membatasi nilai concurrency maksimum menjadi 5 di JavaScript, termasuk untuk konfigurasi sesi lama.
- Mengganti storage key agar konfigurasi 6 jalur dari versi sebelumnya tidak terbawa.

## v16.5 — Stopwatch dan statistik Google Sheets

- Menambahkan stopwatch live selama PDF dirender, dikirim ke AI, diverifikasi, dan dimasukkan ke tabel.
- Menampilkan total durasi, jumlah data, detik per data, dan jumlah halaman setelah proses.
- Menambahkan endpoint session-protected `/api/metrics/ai`.
- Mencatat statistik sukses, gagal, dan dibatalkan ke Google Sheets melalui Apps Script.
- Email pengguna diambil dari session server, bukan input browser.
- Log tidak memuat nama, alamat, nomor telepon, atau isi dokumen pelanggan.
- Health check menampilkan `metricsConfigured` tanpa membuka URL atau secret.


## v16.3 — Validasi wajib alamat luar Kota Batam

- AI dan verifikasi kedua menilai alamat penerima luar Kota Batam secara eksplisit.
- Kode pos 294xx dan nama wilayah Batam mencegah salah tandai alamat lokal.
- Alamat luar Batam memiliki alur keputusan terpisah dari teks “PERLU DICEK”.
- Ekspor dikunci sampai pengguna memilih: hapus baris, atau nyatakan AI salah deteksi dan lanjutkan.
- Pesan, badge, ringkasan, warna, dan status dibedakan agar tidak membingungkan.
- Tombol aksi tabel dinamis memakai event listener, bukan inline handler.

## v16.2 — Branding dan terminologi

- Nama aplikasi pada antarmuka diubah menjadi `mile.posnew.com`.
- Sistem Pos Indonesia yang menjadi tujuan upload disebut `Mile App`.
- Metadata, manifest, halaman login, workspace, halaman 404, dan OG cover diseragamkan.
- Nama teknis `MILE_SESSION_SECRET`, `MILE_ALLOWED_EMAILS`, cookie `__Host-mile_session`, dan identifier internal dipertahankan agar deployment lama tetap kompatibel.
- Hotfix redirect Cloudflare Pages dari v16.1 tetap dipertahankan.

## v16.1 — Cloudflare Pages redirect hotfix

- Memperbaiki loop `/` ↔ `/index.html` pada Pages Assets.
- Menyajikan login dari route asset `/` dan aplikasi dari `/app`.
- Menandai `/app` dan `/beta` sebagai route terlindungi.
- Health version menjadi `20260802-16.1`.

## v16 — Secure Gateway

- Membangun ulang autentikasi dari basis v15 yang stabil.
- Menghapus Firebase SDK dan `firebaseConfig` dari browser.
- Firebase email/password diproses melalui Cloudflare Pages Function (`_worker.js`).
- Memindahkan aplikasi inti dari `index.html` ke `app.html`.
- Menolak HTML/JS/CSS inti bagi pengguna tanpa session.
- Menambahkan cookie session HMAC bertanda tangan, HttpOnly, Secure, dan SameSite=Lax.
- Menambahkan allowlist email dengan default `ikhsan@posnew.com`.
- Melindungi `/api/ai-proxy` dengan session.
- Menghapus file Firebase client lama yang memicu GitHub Secret Scanning.
- Menghapus seluruh Firebase API key dari repository.
- Menambahkan CSP, anti-frame, no-store, origin check, dan pesan error generik.
- Mempertahankan default Gemini 3.6 Flash serta fungsi PDF v15.

## v16.18 — Optimasi Prompt dan Efisiensi Token Gemini 3.7 Flash
- Merapikan dan memadatkan instruksi di `buildPrompt` dan `buildVerificationPrompt` agar lebih langsung pada tujuan.
- Mengimplementasikan `response_format: { type: "json_object" }` di API body untuk memastikan model ringan seperti Gemini 3.7 Flash mengembalikan format JSON yang valid.
- Menekan token output AI dengan membuang whitespace dan markdown tak relevan dari *system instruction*.
- Bundle AI memakai nama baru `ai-pdf-v16-18.js` dan identitas versi Cloudflare dinaikkan ke `20260819-16.18`.

## Update v16.18.1
- Mengubah prompt AI pada `ai-pdf-v16-18.js` agar AI lebih agresif menangkap kode referensi/resi/surat ke dalam kolom `nomor_surat`.
- Memperketat filter instruksi AI untuk membuang kombinasi angka dan huruf panjang secara acak yang sebelumnya salah terdeteksi sebagai nama penerima.

## Update v16.18.2
- Mengupdate instruksi pada AI agar proaktif menangkap `PERIHAL SURAT` (subject) di dalam kolom `nomor_surat` (tidak hanya berupa angka/nomor).
