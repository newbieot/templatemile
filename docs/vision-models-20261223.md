# Katalog vision CosmosIn — 23 Desember 2026

Sumber: [API katalog model CosmosIn](https://api.cosmosin.io/v1/models) dan [Models & pricing CosmosIn](https://cosmosin.io/models), diambil 23 Desember 2026. [Snapshot terstruktur](cosmosin-models-20261223.json) menyimpan seluruh 42 model beserta ID, modalitas input/output, kapabilitas, parameter yang didukung, tarif USD, dan hash SHA-256 sumber.

Katalog OCR v26.78 memakai **35 model vision** yang menerima gambar (`image`) dan menghasilkan teks (`text`) melalui `/v1/chat/completions`, diurutkan menaik menurut tarif input USD per 1 juta token (lalu tarif output dan ID).

| # | Model | Input / 1M | Cached / 1M | Output / 1M |
| ---: | --- | ---: | ---: | ---: |
| 1 | `subq-savant-1.4` | Gratis | Gratis | Gratis |
| 2 | `glm-5.3-flash:eco` | $0.03 | $0.003 | $0.10 |
| 3 | `deepseek-v4.1-flash:eco` | $0.03 | $0.003 | $0.12 |
| 4 | `minimax-m3.1-flash:eco` | $0.03 | $0.003 | $0.12 |
| 5 | `gpt-6-luna` *(Fallback otomatis)* | $0.035 | $0.0035 | $0.10 |
| 6 | `qwen3.8-27b` | $0.05 | $0.0125 | $1.57 |
| 7 | `gpt-6-luna-fast` *(Default OCR)* | $0.053 | $0.0053 | $0.15 |
| 8 | `kimi-k3.2-flash:eco` | $0.06 | $0.006 | $0.24 |
| 9 | `deepseek-v4.1-flash` | $0.065 | $0.005 | $0.35 |
| 10 | `deepseek-v4.1-flash-1214` | $0.065 | $0.005 | $0.35 |
| 11 | `qwen4-35b-abliterated` | $0.07 | $0.011 | $0.23 |
| 12 | `hy4-flash` | $0.07 | $0.004 | $0.28 |
| 13 | `glm-5.3-flash` | $0.075 | $0.015 | $0.24 |
| 14 | `minimax-m3:eco` | $0.075 | $0.008 | $0.30 |
| 15 | `gpt-6.1-terra` | $0.12 | $0.012 | $0.36 |
| 16 | `gemini-3.8-flash` | $0.12 | $0.012 | $0.60 |
| 17 | `minimax-m4:eco` | $0.13 | $0.013 | $0.50 |
| 18 | `deepseek-v4-pro:eco` | $0.16 | $0.016 | $0.48 |
| 19 | `glm-5.3-flash-abliterated` | $0.17 | $0.036 | $0.68 |
| 20 | `deepseek-v4.1-flash:fenrir` | $0.17 | $0.004 | $0.70 |
| 21 | `gpt-6.1-terra-fast` | $0.18 | $0.018 | $0.54 |
| 22 | `glm-5.3:eco` | $0.21 | $0.021 | $0.66 |
| 23 | `glm-5.4:eco` | $0.21 | $0.021 | $0.66 |
| 24 | `deepseek-v4.1-flash-abliterated` | $0.21 | $0.03 | $0.76 |
| 25 | `deepseek-v4.1-flash-abliterated-fast` | $0.21 | $0.035 | $0.76 |
| 26 | `gpt-6.2-sol` | $0.22 | $0.022 | $0.66 |
| 27 | `gemini-4-hydrogen` | $0.24 | $0.024 | $1.20 |
| 28 | `gemini-helium` | $0.24 | $0.024 | $1.20 |
| 29 | `deepseek-v4.1-flash:netra` | $0.30 | $0.05 | $1.20 |
| 30 | `gpt-6.2-sol-fast` | $0.33 | $0.033 | $0.99 |
| 31 | `kimi-k3.1-pro:eco` | $0.42 | $0.042 | $2.10 |
| 32 | `gpt-6.3-astra` | $0.50 | $0.05 | $1.50 |
| 33 | `kimi-k3:eco` | $0.60 | $0.06 | $3.00 |
| 34 | `gpt-6.3-astra-fast` | $0.75 | $0.075 | $2.25 |
| 35 | `kimi-k3.1-pro-abliterated` | $2.10 | $0.21 | $4.20 |

Model yang tidak dipakai untuk OCR (7 model):
- Teks saja (tanpa vision): `deepseek-v4-flash`, `deepseek-v4-pro`, `glm-5.3`, `glm-5.3-abliterated`.
- Generasi gambar (`output: image`): `gpt-image-2.6-flare`, `gpt-image-2.6-sunburst`.
- Embedding (`output: embedding`): `qwen3-embedding-8b`.

Alias lama yang sudah tidak ada di katalog CosmosIn dihapus (`minimax-m4`, `minimax-m3.1-flash`, `minimax-m3`, `kimi-k2.5`, `kimi-k2.6`, `kimi-k2.7-code`, `kimi-k3`, `kimi-k3-mod`, `kimi-k3.1-pro`, `mimo-v2.6-pro`, `mimo-v2.6-pro-mod`, `step-5-preview`, `glm-5.3-flash-mod`, `glm-5v-turbo`, `glm-5.3-flashx`, `glm-5.3-flashx-mod`, `deepseek-v4.1-flash-mod`, `deepseek-v4.1-flash-uncensored`, `qwen-3.8-max`, `qwen-3.8-max-0902`, `gpt-5.6-luna`, `gpt-5.6-terra`, `gpt-5.6-sol`, `gpt-6-sol`, `gpt-6.1-sol`, `gpt-6-astra`).

Mulai v26.79, default OCR memakai `gpt-6-luna-fast` dengan fallback otomatis `gpt-6-luna`. Seluruh 35 model vision tetap dapat dipilih manual di **Pengaturan AI** (`/app`, `/beta`, `/mitigasi`) dan diuji satu per satu menggunakan **Tes layanan AI** maupun pemrosesan PDF.
