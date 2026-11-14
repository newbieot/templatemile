# Label sekolah Belakang Padang (14 November 2026)

Kebijakan layanan: Belakang Padang memakai antrean CN23 walaupun kota administratifnya Batam. Galang dan wilayah lokal Batam lainnya tetap memakai Excel lokal.

PDF sumber terdiri dari 21 halaman pindai. Alamat pengirim di Bilah Barat, Labuhan Batu tidak dipakai sebagai tujuan. Teks penerima ditranskripsikan ke `tests/belakang-padang-labels.test.js`; PDF dan foto sumber tidak disalin ke repository.

Beberapa nama sekolah menyebut Belakang Padang sedangkan baris alamatnya hanya berisi kampung/pulau dan Batam. Nama sekolah tersebut melengkapi hasil Batam tanpa kecamatan. Alamat yang sudah memiliki kecamatan atau kota lain tetap diprioritaskan. Nama penerima termasuk dalam pemeriksaan cache sehingga koreksi nama memicu pencocokan ulang.

Padanan alamat tambahan memakai kode pos dari database nasional aplikasi, bukan menyalin kode pos baru dari web:

- Jalan Raya Sekanak → Sekanak Raya, Belakang Padang. [Kemendikdasmen, SMAN 2 Batam, NPSN 11000359](https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/11000359).
- Geranting → Pulau Terong, Belakang Padang. [Dishub Kota Batam, Renja 2026, halaman 35](https://dishub.batam.go.id/wp-content/uploads/sites/3/2025/09/DISHUB_RENJA_2026.pdf).
- Jalan Kasu Barat → Kasu, Belakang Padang. [Kemendikdasmen, SMP Negeri 7 Batam, NPSN 11000373](https://referensi.data.kemdikbud.go.id/tabs.php?npsn=11000373).

Verifikasi mencakup 21 pasangan nama/alamat pada app, beta, dan review, serialisasi Excel, serta impor ke validator helper. Ini menguji hasil teks setelah ekstraksi; pembacaan OCR gambar dan transaksi kiriman produksi tetap bergantung pada layanan masing-masing.
