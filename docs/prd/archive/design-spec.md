# Design Spec — Aplikasi Absensi Karyawan WFH

| | |
|---|---|
| **Slug** | `absensi-wfh-karyawan` |
| **PRD rujukan** | `prd.md` v0 |
| **Design doc rujukan** | `design-doc.md` v0 |
| **Platform** | web |
| **Versi** | v0 (draft) |
| **Tanggal** | 2026-12-09 |

> Dokumen ini menjawab **bagaimana terasa dan terlihat**. Bukan file desain.
> Setiap keputusan visual harus punya alasan yang bisa diuji, bukan "biar cantik".

## Prinsip Desain

Tiga prinsip yang memutuskan perdebatan saat tim tidak sepakat:

1. **TODO** — mis. "satu aksi utama per layar".
2. **TODO** — mis. "data boleh padat, tapi keputusan harus jelas".
3. **TODO** — mis. "lebih baik kosong dengan panduan daripada penuh dengan kebisingan".

**Anti-prinsip:** TODO — hal yang secara sadar tidak dilakukan (mis. bukan aplikasi yang penuh gamifikasi).

## Arah Visual

- **Karakter:** TODO (tenang / tegas / hangat / teknis)
- **Tipografi:** TODO (keluarga, skala, alasan)
- **Warna:** TODO (peran warna: latar, teks, aksen, status; bukan daftar hex tanpa alasan)
- **Bentuk & ruang:** TODO (radius, kepadatan, grid)
- **Ikonografi:** TODO
- **Referensi:** TODO (produk yang jadi acuan dan bagian mana yang diambil)

## Peta Layar

| # | Layar | Tujuan | Masuk dari | Keluar ke | Prioritas |
|---|---|---|---|---|---|
| S1 | TODO | TODO | TODO | TODO | wajib |
| S2 | TODO | TODO | TODO | TODO | wajib |

```text
[S1 Utama] → [S2 Detail] → [S3 Aksi]
     ↘ [S4 Kosong / panduan awal]
```

## Alur Utama

### Alur 1 — TODO (nama alur)

1. TODO
2. TODO
3. TODO

- **Titik keputusan:** TODO
- **Kondisi gagal:** TODO
- **Pemulihan:** TODO
- **Waktu yang diharapkan:** TODO

### Alur 2 — TODO

1. TODO
2. TODO

## Komponen

| Komponen | Dipakai di | Varian | State | Catatan |
|---|---|---|---|---|
| TODO | TODO | TODO | default / hover / aktif / nonaktif / error | TODO |

### Aturan komponen

- **Ukuran target sentuh:** TODO (min. 44pt iOS / 48dp Android)
- **Jarak antar elemen:** TODO
- **Hierarki aksi:** TODO (satu aksi primer per layar)
- **Feedback:** TODO (bagaimana sistem memberi tahu aksi berhasil/gagal)

## State & Edge Case

> Bagian yang paling sering dilupakan dan paling sering jadi bug.

| Kondisi | Tampilan | Aksi yang tersedia | Teks |
|---|---|---|---|
| Memuat pertama kali | TODO | TODO | TODO |
| Kosong (belum ada data) | TODO | TODO | TODO |
| Memuat ulang | TODO | TODO | TODO |
| Gagal jaringan | TODO | TODO | TODO |
| Data tidak valid | TODO | TODO | TODO |
| Izin ditolak | TODO | TODO | TODO |
| Data sangat banyak | TODO | TODO | TODO |
| Teks sangat panjang | TODO | TODO | TODO |

## Aksesibilitas

- **Kontras minimum:** TODO (mis. 4.5:1 untuk teks normal)
- **Ukuran teks dinamis:** TODO
- **Pembaca layar:** TODO (label, urutan fokus)
- **Navigasi tanpa sentuh:** TODO
- **Gerak & animasi:** TODO (hormati preferensi kurangi gerak)
- **Bahasa sederhana:** TODO (tingkat keterbacaan)

## Adaptasi Platform

| Aspek | Android | iOS | Web | Catatan |
|---|---|---|---|---|
| Navigasi kembali | tombol/gesture sistem | swipe dari tepi | tombol browser | TODO |
| Tipografi | Roboto / Material | SF / Cupertino | sistem | TODO |
| Pola komponen | Material 3 | Cupertino | netral | TODO |
| Izin | dialog sistem | dialog sistem | prompt browser | TODO |
| Notifikasi | channel + izin | APNs + izin | push web | TODO |
| Ukuran layar | TODO | TODO | responsif | TODO |

**Keputusan parity:** TODO — identik di semua platform, atau adaptif per platform? Sebutkan bagian mana yang boleh berbeda.

## Copy & Nada

- **Nada:** TODO
- **Aturan penulisan:** TODO (mis. "pakai kata kerja, bukan kata benda")
- **Pesan error:** TODO (apa yang terjadi + apa yang bisa dilakukan)
- **Pesan kosong:** TODO

## Aset & Kebutuhan Produksi

- **Ikon aplikasi:** TODO
- **Tangkapan layar toko aplikasi:** TODO
- **Font & lisensi:** TODO
- **Ilustrasi / gambar:** TODO
