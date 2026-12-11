# Design Doc — Aplikasi Absensi Karyawan WFH

| | |
|---|---|
| **Slug** | `absensi-wfh-karyawan` |
| **PRD rujukan** | `prd.md` v0 |
| **Stack** | TODO (mis. Flutter 3.x + Riverpod + Supabase) |
| **Versi** | v0 (draft) |
| **Tanggal** | 2026-12-09 |

> Dokumen ini menjawab **bagaimana**. Kalau ada konflik dengan `prd.md`, PRD menang.
> Fokus pada keputusan dan trade-off, bukan menyalin kode.

## Context & Scope

TODO: 1 paragraf latar teknis. Apa yang sudah ada, apa yang baru, apa yang tidak disentuh.
Sertakan diagram konteks sederhana kalau ada lebih dari dua komponen.

```text
[Klien] ⇄ [API] ⇄ [DB]
             ↘ [Layanan eksternal]
```

**Di dalam lingkup:** TODO
**Di luar lingkup:** TODO

## Goals & Non-Goals

### Goals teknis

- TODO: mis. "satu basis kode untuk Android & iOS", "waktu buka < 2 dtk di perangkat 3GB".

### Non-goals teknis

- TODO: mis. "bukan multi-tenant", "bukan real-time sync", "tidak ada offline-first".
  Non-goal harus berupa hal yang masuk akal untuk diinginkan, lalu dipilih untuk tidak dikerjakan.

## Arsitektur

TODO: gambaran lapisan dan tanggung jawab. Sebutkan pola yang dipakai dan alasannya
satu kalimat masing-masing.

```text
UI (widget/screen)
  ↓
State / ViewModel
  ↓
Repository
  ↓
Data source (API / local DB / cache)
```

### Keputusan struktur

| Lapisan | Pilihan | Alasan | Alternatif yang ditolak |
|---|---|---|---|
| UI | TODO | TODO | TODO |
| State | TODO | TODO | TODO |
| Data | TODO | TODO | TODO |

### Alur data

TODO: bagaimana satu aksi pengguna mengalir sampai tersimpan dan tampil kembali.
Sebutkan di mana kesalahan ditangani.

## Model Data

| Entitas | Field penting | Tipe | Aturan | Catatan privasi |
|---|---|---|---|---|
| TODO | TODO | TODO | TODO | TODO |

### Hubungan

TODO: relasi antar entitas, kardinalitas, dan apa yang terjadi saat dihapus.

### Migrasi & versi skema

TODO: bagaimana perubahan skema ditangani setelah ada data pengguna.

## API & Kontrak

| Endpoint / fungsi | Input | Output | Error | Idempoten? |
|---|---|---|---|---|
| TODO | TODO | TODO | TODO | ya / tidak |

TODO: aturan autentikasi, pembatasan laju, dan format error yang konsisten.

## Keputusan & Trade-off

> Bagian terpenting. Tanpa trade-off, dokumen ini cuma daftar teknologi.

### K1 — TODO

- **Konteks:** TODO
- **Keputusan:** TODO
- **Alternatif:** TODO
- **Kenapa ini dipilih:** TODO
- **Yang kita korbankan:** TODO
- **Kapan keputusan ini harus ditinjau ulang:** TODO

### K2 — TODO

- **Konteks:** TODO
- **Keputusan:** TODO
- **Alternatif:** TODO
- **Kenapa ini dipilih:** TODO
- **Yang kita korbankan:** TODO
- **Kapan keputusan ini harus ditinjau ulang:** TODO

## Risiko Teknis

| # | Risiko | Kemungkinan | Dampak | Mitigasi | Pemicu untuk bertindak |
|---|---|---|---|---|---|
| R1 | TODO | tinggi / sedang / rendah | TODO | TODO | TODO |

### Spike yang perlu dilakukan lebih dulu

- TODO: hal yang belum pasti dan lebih murah diuji dengan prototipe kecil.

## Rencana Rilis

| Tahap | Isi | Kriteria selesai |
|---|---|---|
| Internal | TODO | TODO |
| Beta | TODO | TODO |
| Publik | TODO | TODO |

- **Rencana rollback:** TODO
- **Kompatibilitas versi lama:** TODO
- **Rencana pemantauan setelah rilis:** TODO
