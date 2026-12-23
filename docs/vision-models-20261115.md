# Katalog vision CosmosIn — 15 November 2026

> Catatan: digantikan oleh [katalog vision CosmosIn 23 Desember 2026](vision-models-20261223.md) pada v26.78.

Sumber: [Models & pricing CosmosIn](https://cosmosin.io/models), diambil 2026-11-15T11:30:32.773Z. [Snapshot terstruktur](cosmosin-models-20261115.json) menyimpan ID, kemampuan vision, harga, unit, dan hash SHA-256 halaman sumber.

Katalog OCR v26.63 memakai 30 model yang menerima gambar dan menghasilkan teks melalui chat completions. Model generasi gambar tidak dipakai untuk OCR. Urutan harga menaik memakai satu tarif gabungan input dan output per 1 juta token; harga sama diurutkan menurut ID. Harga dapat berubah.

| Model | IDR / 1 juta token |
| --- | ---: |
| `minimax-m3.1-flash` | Rp300 |
| `kimi-k2.5` | Rp350 |
| `mimo-v2.6-pro` | Rp350 |
| `mimo-v2.6-pro-mod` | Rp350 |
| `minimax-m3` | Rp350 |
| `step-5-preview` | Rp350 |
| `glm-5.3-flash` | Rp400 |
| `glm-5.3-flash-mod` | Rp400 |
| `glm-5v-turbo` | Rp400 |
| `kimi-k2.6` | Rp400 |
| `deepseek-v4.1-flash` | Rp450 |
| `deepseek-v4.1-flash-mod` | Rp450 |
| `gemini-3.8-flash` | Rp450 |
| `kimi-k2.7-code` | Rp450 |
| `gpt-6-luna` | Rp500 |
| `qwen-3.8-max` | Rp500 |
| `qwen-3.8-max-0902` | Rp500 |
| `glm-5.3-flashx` | Rp550 |
| `glm-5.3-flashx-mod` | Rp550 |
| `gpt-5.6-luna` | Rp550 |
| `kimi-k3.1-pro` | Rp550 |
| `kimi-k3` | Rp650 |
| `kimi-k3-mod` | Rp650 |
| `gpt-6.1-terra` | Rp850 |
| `gpt-5.6-terra` | Rp950 |
| `gpt-6-sol` | Rp1.000 |
| `gpt-6.1-sol` | Rp1.050 |
| `gpt-5.6-sol` | Rp1.300 |
| `deepseek-v4.1-flash-uncensored` | Rp2.000 |
| `gpt-6-astra` | Rp2.500 |

Pilihan baru: `mimo-v2.6-pro-mod`, `glm-5.3-flash-mod`, `deepseek-v4.1-flash-mod`, `glm-5.3-flashx-mod`, `kimi-k3-mod`, `gpt-6.1-terra`, `deepseek-v4.1-flash-uncensored`.

Alias yang tidak tercantum pada katalog terbaru dihapus: `claude-haiku-5.5`, `claude-sonnet-5`, `claude-opus-4.8`, `claude-fable-5.1`, `claude-opus-5`, `claude-opus-5.5`, `claude-sonnet-5.5`, `qwen-3.8-flash`.

Sejak v26.72, default OCR adalah DeepSeek V4.1 Flash, dengan fallback otomatis [DeepSeek V4.1 Flash Fenrir](https://cosmosin.io/models/deepseek-v4.1-flash:fenrir). Model lainnya dipilih manual. GPT memakai parameter reasoning/token OpenAI yang sudah tersedia; model manual lainnya memakai pesan gambar dan instruksi JSON tanpa parameter khusus provider.

Verifikasi otomatis memeriksa kesesuaian katalog app/Beta/review, kedua runtime, dan allowlist gateway; harga serta urutan menaik; penolakan model teks, generasi gambar, dan alias lama; pemilihan manual; payload gambar; serta default/fallback. Respons provider dalam tes disimulasikan, sehingga ini bukan klaim bahwa semua rute telah berhasil menjalankan OCR produksi.
