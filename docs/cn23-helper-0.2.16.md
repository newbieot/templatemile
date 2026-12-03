# Mile CN23 Helper 0.2.16 — 3 Desember 2026

Memperbaiki penghentian di kolom **Service / Produk** pada versi 0.2.15:

- Pemilihan autocomplete untuk **Service** (`PKH-POS REGULER / SLA : 3`), **HS Code**, dan **Negara Asal** kembali memindai daftar pilihan aktif dengan pencocokan kode layanan, sehingga tidak terhenti ketika atribut `aria-owns` Element UI tidak memiliki target `id` di DOM.
- Pembatasan pemilihan otomatis **paling atas** tetap hanya berlaku pada kolom **Kelurahan / Kecamatan / Kota / Kode Pos** (`#addressDetail`) dan tetap mengabaikan saran buku alamat pada kolom **Nama Penerima**.

Unduhan: https://mile.posnew.com/unduhan
