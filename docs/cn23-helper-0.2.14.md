# Mile CN23 Helper 0.2.14 — 3 Desember 2026

Pencarian kolom **Kelurahan / Kecamatan / Kota / Kode Pos** (`#addressDetail`)
pada form CN23 diperbarui agar tidak berhenti atau bengong saat memilih wilayah:

- **Input utama Kelurahan + Kabupaten/Kota**: ekstensi mengetikkan gabungan
  `recipient_village` dan `recipient_city` dari Excel (contoh: `TEBING KARIMUN`,
  `SUNGAI LEKOP BINTAN`, `TANJUNG AYUN SAKTI TANJUNG PINANG`), termasuk untuk
  baris `CITY POSTCODE` yang memiliki nama kelurahan.
- **Pilih paling atas otomatis**: begitu daftar hasil Mile muncul (setelah
  indikator loading selesai), ekstensi langsung mengklik pilihan paling atas,
  menunggu **Kode Pos** dan **Kode Zona** terkunci dari Mile, lalu melanjutkan
  proses layanan, detail dokumen, PDRI, pembayaran, dan Selesai.
- **Fallback otomatis bila pencarian pertama kosong**: jika gabungan Kelurahan +
  Kabupaten tidak memunculkan pilihan di Mile (misalnya perbedaan nama
  kabupaten atau ejaan), ekstensi otomatis mencoba urutan fallback
  (`Kecamatan + Kabupaten`, `Kelurahan`, `Kabupaten + Kode Pos`, `Kode Pos`,
  `Kecamatan`, `Kabupaten`) dan memilih pilihan paling atas yang muncul.

Format workbook, pilihan sumber pengirim korporat (**Ikuti Excel** / **Ikuti
Mile**), batas 30/80 karakter penerima, pengecualian Belakang Padang, serta
kompatibilitas Chrome 88+ tetap sama seperti versi 0.2.13.

## Memperbarui

1. Saat antrean berhenti, ekstrak ZIP 0.2.14 menimpa folder ekstensi lama.
2. Buka `chrome://extensions`, tekan **Reload / Muat ulang**, lalu refresh tab Mile.
3. Pastikan panel tertulis **0.2.14**, upload Excel, dan klik **Start**.

Validasi memakai form lokal, panel upload, dan worker antrean. Pengujian meliputi
pencarian `TEBING KARIMUN` dengan beberapa kode pos berbeda di Mile, pemilihan
otomatis opsi paling atas, pengabaian spinner loading, fallback saat pencarian
pertama kosong, serta seluruh skenario lintas navigasi dan Chrome 88/109.
Pengujian tidak membuat transaksi Mile produksi.

Unduhan: https://mile.posnew.com/unduhan
