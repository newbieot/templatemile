# Mile CN23 Helper 0.2.17 — 11 Desember 2026

Pembaruan akurasi pemilihan wilayah tujuan (`#addressDetail`) serta dukungan **Firefox / Violentmonkey Userscript**:

- **Peringkat wilayah berjenjang (Akurat → Satu Kecamatan → Cadangan Kota)**:
  1. **Tier 1 (Akurat)**: mencocokkan Kelurahan + Kecamatan + Kota/Kabupaten (termasuk ejaan rapat seperti `TANJUNG BATU BARAT` ↔ `TANJUNGBATU BARAT`, batas nama kelurahan tepat seperti `PEMATANG DUKU` vs `PEMATANG DUKU TIMUR`, serta tie-break kode pos Excel seperti `LANGKAI SIAK 28671` vs `28623`).
  2. **Tier 2 (Satu Kecamatan)**: jika kelurahan dari Excel belum ada di daftar Mile, otomatis fallback ke `Kecamatan + Kota/Kab` (contoh `KUNDUR KARIMUN`, `BUKIT BESTARI TANJUNG PINANG`) atau alias kecamatan induk pemekaran (contoh `TUAH MADANI` → `TAMPAN PEKANBARU`, `BINAWIDYA` → `TAMPAN`, `KULIM` → `TENAYAN RAYA`, `BATHIN SOLAPAN` → `MANDAU`) sehingga pilihan tetap berada di 1 kecamatan yang relevan.
  3. **Penolakan opsi salah kota & pengenalan auto-select 1 hasil Mile**: opsi dari kabupaten/kota lain ditolak (kecuali nama desa + kecamatan utama cocok persis), popper dibatasi ke `.el-autocomplete-suggestion.alamat` (mengabaikan `aria-controls="id"` literal dan saran `#namapenerima`), serta hasil tunggal yang langsung dikunci Mile tanpa membuka dropdown `<li>` dikenali otomatis.
- **Userscript Firefox / Violentmonkey**:
  - Tersedia di `https://mile.posnew.com/downloads/Mile-CN23-Helper.user.js` (memakai `@require https://mile.posnew.com/downloads/xlsx.full.min.js`, `GM_getValue`/`GM_setValue`, dan tombol melayang `CN23 · 0.2.17` di sudut kanan atas halaman Mile).
  - Membagikan 100% logika antrean, panel, dan otomatisasi form yang sama dengan ekstensi Chrome 0.2.17.

Unduhan: https://mile.posnew.com/unduhan
