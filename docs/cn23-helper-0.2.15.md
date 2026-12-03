# Mile CN23 Helper 0.2.15 — 3 Desember 2026

Memperbaiki masalah pada versi 0.2.14 ketika kolom **Nama Penerima**
(`#namapenerima`) menampilkan daftar saran buku alamat Mile (misalnya mengetik
`MTSN TANJUNGPINANG` memunculkan saran `SAMSAT TANJUNGPINANG / 08117040880`):

- **Pemilihan otomatis hanya untuk kolom wilayah tujuan (`#addressDetail`)**:
  ekstensi mengikat pencarian daftar dropdown melalui `aria-owns` / `aria-controls`
  pada input maupun wrapper `.el-autocomplete`, tidak pernah jatuh ke dropdown
  milik kolom lain saat hasil wilayah masih dimuat, dan menolak saran kontak
  buku alamat.
- **Tutup popup Nama Penerima & jaga nilai Excel**: setelah `#namapenerima`
  diisi, popup autocomplete ditutup otomatis (`Escape` dan klik luar). Nilai
  nama, telepon, dan alamat penerima tetap dijaga sesuai Excel setelah pemilihan
  wilayah, sebelum hitung PDRI, dan sebelum klik Selesai.
- **Pencarian Kelurahan + Kabupaten dan fallback tetap aktif**: tetap mengetik
  Kelurahan + Kabupaten/Kota (contoh `TEBING KARIMUN`), memilih hasil paling
  atas di kolom wilayah tujuan, dan memakai fallback otomatis bila hasil pertama
  kosong.

## Memperbarui

1. Saat antrean berhenti, ekstrak ZIP 0.2.15 menimpa folder ekstensi lama.
2. Buka `chrome://extensions`, tekan **Reload / Muat ulang**, lalu refresh tab Mile.
3. Pastikan panel tertulis **0.2.15**, upload Excel, dan klik **Start**.

Unduhan: https://mile.posnew.com/unduhan
