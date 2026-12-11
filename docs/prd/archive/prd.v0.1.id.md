# PRD — Aplikasi Absensi Karyawan WFH

## 1. Executive Summary

### Problem Statement

Spesifikasi meminta karyawan WFH mengirim absensi dengan waktu dan foto, sementara HR perlu mengelola data karyawan dan meninjau kiriman tanpa mengedit absensi. Hambatan berupa bukti foto yang tersebar dan rekap manual dipilih sebagai dasar masalah, tetapi Frans juga menyatakan belum ada proses operasional dan produk ini masih berupa demo; masalah tersebut belum divalidasi lewat penggunaan nyata.

### Proposed Solution

Bangun aplikasi web demo dengan frontend React, backend NestJS, satu database MySQL, dan arsitektur modular monolith. Karyawan login lalu mengirim satu check-in dengan foto; waktu dibuat server. HR dapat menambah, membaca, memperbarui, dan menonaktifkan data karyawan, serta melihat semua kiriman absensi dalam mode baca saja.

### Success Criteria

| #   | Kriteria                                             | Target                                                                                 | Cara ukur                                                                         |
| --- | ---------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1   | Check-in uji tersimpan bersama foto dan waktu server | Minimal 19 dari 20 kiriman sintetis (≥95%)                                             | Jalankan skenario demo dengan 2 akun karyawan dan periksa semua record sebagai HR |
| 2   | Alur inti berjalan dari ujung ke ujung               | 4 dari 4 alur lulus: login karyawan, check-in, CRUD master oleh HR, dan tinjau absensi | Checklist uji penerimaan sebelum demo                                             |
| 3   | Pembatasan akses dipatuhi                            | 0 akses lintas karyawan yang berhasil; HR tidak dapat mengubah absensi                 | Uji akses dengan akun karyawan A, karyawan B, dan HR                              |
| 4   | Batas waktu demonstrasi dipenuhi                     | Selesai dalam 3–4 hari; batas maksimum 5 hari                                          | Catat tanggal mulai dan tanggal demo                                              |

## 2. Problem & Bukti

### Masalah

Skenario yang hendak diuji: karyawan mengirim foto sebagai bukti check-in WFH, lalu HR harus menemukan kiriman yang benar dan mencocokkannya dengan waktu serta karyawan. Jika kiriman masuk lewat chat, bukti dapat tersebar di beberapa percakapan dan HR perlu merekapnya secara manual. Ini adalah hipotesis alur berdasarkan use case, bukan kejadian produksi yang sudah diamati.

### Bukti

| Bukti                                                                    | Sumber                        | Kekuatan                                                          |
| ------------------------------------------------------------------------ | ----------------------------- | ----------------------------------------------------------------- |
| Karyawan diminta login, mencatat tanggal/waktu, dan mengunggah foto      | Spesifikasi gambar dari Frans | Kuat sebagai kebutuhan demo; bukan bukti efektivitas operasional  |
| HR diminta menambah/memperbarui master karyawan dan melihat absensi saja | Spesifikasi gambar dari Frans | Kuat sebagai batas peran yang diminta                             |
| Bukti absensi via chat/foto dan rekap manual dipilih sebagai hambatan    | Jawaban intake Frans          | Sedang; jawaban ini perlu diuji karena belum ada proses berjalan  |
| Belum ada proses atau kode yang berjalan; ini rencana/demo               | Jawaban intake Frans          | Kuat untuk menetapkan bahwa PRD ini bukan migrasi sistem          |
| Belum ada observasi atau metrik penggunaan dari karyawan/HR              | Belum tersedia                | Belum ada bukti; validasi lapangan tetap diperlukan sebelum pilot |

### Kenapa sekarang

Frans menetapkan target demonstrasi teknis 3–4 hari dengan batas 5 hari dan memilih stack yang harus ditampilkan. Dokumen ini memotong lingkup agar demonstrasi menunjukkan struktur basis data, API CRUD, integrasi React–NestJS, autentikasi peran, dan unggah foto tanpa mengklaim kesiapan produksi.

## 3. Users, Personas & Stories

### Persona utama

- **Siapa:** HR/admin yang mengelola master karyawan dan meninjau check-in.
- **Konteks:** Browser web untuk mengubah data karyawan dan melihat kiriman berdasarkan tanggal.
- **Kemahiran:** Belum diukur; UI memakai pola formulir dan tabel standar.
- **Alternatif:** Belum ada proses berjalan; chat/foto masih hipotesis kebutuhan.

### Persona sekunder

Karyawan WFH login, membuat check-in sendiri, dan hanya melihat kirimannya sendiri.

### User Stories

- **US1** — Sebagai karyawan WFH, saya ingin mengirim check-in dengan foto supaya kehadiran tercatat dengan waktu server.
  - **Acceptance criteria:** Karyawan hanya dapat mengirim untuk dirinya; satu foto valid wajib; check-in kedua pada tanggal yang sama ditolak.
- **US2** — Sebagai HR/admin, saya ingin mengelola master dan melihat absensi supaya bukti tersimpan terpusat.
  - **Acceptance criteria:** HR dapat membuat, membaca, memperbarui, dan menonaktifkan master karyawan.
  - **Acceptance criteria:** HR dapat membuka foto/record, tetapi tidak dapat mengubah atau menghapus absensi.
- **US3** — Sebagai pemilik demo, saya ingin menguji batas akses supaya kegagalan otorisasi terdeteksi sebelum demo.
  - **Acceptance criteria:** Tidak ada akses karyawan A ke record atau foto karyawan B; HR dapat membaca semua kiriman.

### Jobs-to-be-done

> Ketika memperagakan absensi WFH, saya ingin bukti check-in tercatat terpusat supaya HR dapat meninjau tanpa mengumpulkan foto dari percakapan.

### Bukan pengguna kami

- Manajer, payroll, pengelola cuti, dan auditor eksternal.
- Karyawan nyata selama demo berbasis data sintetis.

## 4. Goals & Non-Goals

### Goals

| #   | Goal                                            | Metrik                                                             | Target                            |
| --- | ----------------------------------------------- | ------------------------------------------------------------------ | --------------------------------- |
| G1  | Membuktikan alur check-in dan penyimpanan bukti | Kiriman sintetis dengan waktu server dan foto yang dapat dibuka HR | ≥95% dari 20 kiriman              |
| G2  | Menunjukkan integrasi full-stack                | Alur inti yang lulus checklist penerimaan                          | 4/4 alur sebelum hari ke-5        |
| G3  | Menjaga batas akses sesuai peran                | Akses lintas karyawan yang berhasil                                | 0 kasus pada seluruh skenario uji |

### Non-Goals

- Membuktikan produktivitas atau kerja penuh selama satu hari; satu foto hanya merekam satu momen.
- Check-out, total durasi, kalender shift, keterlambatan, ketidakhadiran, cuti, atau payroll.
- Pengenalan wajah, GPS, pelacakan aktivitas, atau pengambilan gambar berkala.
- Dukungan beberapa jenis database sekaligus, layanan microservices yang dideploy terpisah, atau aplikasi native.
- Penggunaan data/foto karyawan nyata, integrasi HRIS, laporan ekspor, reset password, dan autentikasi SSO.

## 5. Scope & Appetite

- **Appetite:** Target pengerjaan 3–4 hari; batas maksimum 5 hari sesuai brief. Ini timebox demonstrasi, bukan komitmen kesiapan produksi.
- **Tim:** Memerlukan kemampuan full-stack React dan NestJS; Frans menyatakan akan merawat kode setelah versi pertama. Jumlah pelaksana implementasi tidak menjadi asumsi kapasitas produk.
- **Tenggat eksternal:** Demo harus selesai paling lambat hari ke-5.

### Wajib ada (versi pertama)

1. Login untuk peran karyawan dan HR dengan akun dummy.
2. Satu check-in karyawan per tanggal, foto wajib, dan waktu server.
3. HR CRUD master karyawan serta daftar/detail absensi baca-saja.

### Menyusul (secara sadar ditunda)

1. Laporan/ekspor, cuti, dan payroll.
2. Check-out, shift, aturan keterlambatan, dan kebijakan koreksi.
3. Pilot dengan data nyata, retensi foto produksi, integrasi HRIS, dan layanan cloud/storage terpilih.

## 6. Alur Solusi

1. Pengguna membuka URL demo dan login dengan akun email/password sintetis.
2. API memeriksa kredensial dan peran; karyawan diarahkan ke halaman check-in, HR ke halaman administrasi.
3. Karyawan melihat status check-in miliknya pada tanggal berjalan.
4. Karyawan memilih satu foto JPG/PNG melalui kontrol unggah dan mengirim check-in.
5. API memvalidasi ukuran/format, mengambil waktu dari server, menolak duplikasi, lalu menyimpan record serta referensi foto.
6. Aplikasi menampilkan konfirmasi dan timestamp yang telah disimpan.
7. HR membuat atau memperbarui master karyawan, atau menonaktifkan akun tanpa menghapus riwayat absensi.
8. HR memfilter daftar absensi dan membuka detail/foto; kontrol edit dan hapus absensi tidak tersedia.

**Kondisi gagal:** file bukan JPG/PNG atau lebih dari 5 MiB ditolak dengan alasan yang ditampilkan; check-in kedua ditolak tanpa mengganti kiriman pertama; sesi habis meminta login ulang; kegagalan jaringan tidak boleh menghasilkan konfirmasi sukses palsu. Kiriman offline tidak disimpan.

## 7. Kebutuhan Fungsional

### F1 — Login dan otorisasi

- **Tujuan:** Memisahkan akses karyawan dan HR.
- **Perilaku:** Akun demo email/password memakai peran `employee` atau `hr_admin`; API memeriksa izin.
- **Acceptance criteria:**
  - [ ] Kredensial valid masuk ke halaman sesuai peran; kredensial salah ditolak.
  - [ ] Karyawan tidak dapat membaca record/foto karyawan lain.
  - [ ] HR membaca semua absensi, tetapi mutasi absensi ditolak.
- **Prioritas:** Wajib. **Tidak termasuk:** SSO, reset password, multi-organisasi.

### F2 — Check-in dengan foto

- **Tujuan:** Mencatat satu check-in harian dengan waktu server.
- **Perilaku:** Foto JPG/PNG maksimal 5 MiB wajib; API menentukan waktu dan menolak duplikasi.
- **Acceptance criteria:**
  - [ ] Foto kosong, format salah, atau file di atas batas ditolak.
  - [ ] Timestamp dibuat server dan tampil dalam Asia/Jakarta.
  - [ ] Minimal 19/20 kiriman sintetis menyimpan timestamp dan foto yang dapat dibuka HR.
  - [ ] Check-in kedua ditolak tanpa mengganti record pertama.
- **Prioritas:** Wajib. **Tidak termasuk:** Check-out, GPS, pengenalan wajah, hitung durasi.

### F3 — Master karyawan

- **Tujuan:** Menyediakan CRUD lewat API dan UI HR.
- **Perilaku:** HR mengelola ID, nama, email kerja, dan status; penghapusan berarti menonaktifkan.
- **Acceptance criteria:**
  - [ ] HR membuat ID unik, membaca, dan memperbarui data yang tetap tersimpan setelah reload.
  - [ ] Karyawan nonaktif tidak dapat login; riwayatnya tetap tersedia.
  - [ ] Endpoint master menolak akses karyawan.
- **Prioritas:** Wajib. **Tidak termasuk:** Alamat, nomor telepon, impor massal.

### F4 — Tinjau absensi baca-saja

- **Tujuan:** Memusatkan tinjauan HR.
- **Perilaku:** HR melihat daftar, waktu server, dan foto privat; karyawan hanya melihat kirimannya sendiri.
- **Acceptance criteria:**
  - [ ] HR memfilter data demo berdasarkan tanggal atau ID/nama.
  - [ ] Foto hanya tampil setelah otorisasi; API/UI menolak edit dan hapus absensi.
- **Prioritas:** Wajib. **Tidak termasuk:** Persetujuan, koreksi, ekspor, analisis produktivitas.

### F5 — Integrasi React, NestJS, dan MySQL

- **Tujuan:** Membuktikan integrasi full-stack dengan data persisten.
- **Perilaku:** React memakai REST API; NestJS memvalidasi data dan menyimpan master/absensi di MySQL. Komponen khusus mencakup formulir, unggah foto, dan tabel.
- **Acceptance criteria:**
  - [ ] Semua alur inti memakai API dan MySQL; record tetap ada setelah reload.
  - [ ] Tes membuktikan CRUD master serta create/read absensi.
- **Prioritas:** Wajib. **Tidak termasuk:** Database kedua dan service yang dideploy terpisah.

## 8. Platform & Non-Fungsional

### Stack & lingkungan

| Aspek                 | Keputusan                                                            |
| --------------------- | -------------------------------------------------------------------- |
| Backend / frontend    | JavaScript/TypeScript + NestJS; React.js                             |
| Database / arsitektur | Satu MySQL; modular monolith, bukan service terpisah                 |
| Deployment            | Cloud terkelola dengan URL; provider dan biaya menunggu keputusan O1 |
| Auth / layanan        | Email-password sintetis (A4); belum ada integrasi eksternal          |
| Kode / perawatan      | Greenfield; Frans merawat setelah demo                               |
| File                  | Penyimpanan foto privat persisten harus dipilih sebelum deploy       |

### Matriks platform

| Kapabilitas                           | Android/iOS native | Web   | Desktop native |
| ------------------------------------- | ------------------ | ----- | -------------- |
| Login, check-in foto, administrasi HR | Tidak              | Wajib | Tidak          |

### Non-fungsional

| Aspek         | Target                                                                | Verifikasi                    |
| ------------- | --------------------------------------------------------------------- | ----------------------------- |
| Performa      | API p95 ≤2 detik; 5 pengguna; 1.000 record (A10)                      | Uji beban demo                |
| Ukuran        | Bundle awal ≤500 KiB gzip (A13)                                       | Ukur build produksi           |
| Offline       | 0 check-in tersimpan tanpa jaringan (A11)                             | Putus jaringan dan cek record |
| Keamanan      | 0 akses lintas karyawan; foto tidak publik                            | Uji peran dan URL foto        |
| Aksesibilitas | 4 layar keyboard; kontras ≥4,5:1 (A14)                                | Uji manual dan kontras        |
| Lokalisasi    | 100% teks UI Indonesia; waktu Asia/Jakarta (A12)                      | Review UI dan timestamp       |
| Logging       | 3 jenis event: login, check-in, perubahan master; tanpa password/foto | Periksa log uji               |

## 9. AI System Requirements

Tidak berlaku — tidak ada komponen AI/LLM di versi ini.

## 10. Technical Specifications

> Arsitektur rinci dan trade-off berada di `design-doc.md`.

### Architecture Overview

React web memakai HTTPS ke REST API NestJS modular monolith; API mengotorisasi peran, memvalidasi data, lalu memakai MySQL. Foto disimpan privat; provider persisten belum dipilih (O1).

```text
[React Web] --HTTPS--> [NestJS: Auth | Employees | Attendance] --> [MySQL]
                                      +--> [Private photo storage]
```

Detail: `design-doc.md` §Arsitektur.

### Integration Points

| Integrasi             | Tipe / data                                      | Auth / batas                                                   |
| --------------------- | ------------------------------------------------ | -------------------------------------------------------------- |
| React ↔ NestJS        | REST: login, master, check-in, baca absensi      | Sesi/token dipilih di design doc; alur inti tidak memakai mock |
| NestJS ↔ MySQL        | Akun, peran, karyawan, timestamp, referensi foto | Rahasia melalui konfigurasi lingkungan                         |
| NestJS ↔ file storage | Foto check-in                                    | Privat; provider dan biaya menunggu O1                         |

### Security & Privacy

Demo memakai akun sintetis dan foto non-pribadi. Password disimpan sebagai hash; foto tidak boleh publik. Karyawan hanya membaca record sendiri; HR membaca semua kiriman tetapi tidak mengubah absensi. Sebelum pilot nyata, Frans/HR harus menutup tujuan, akses, retensi, penghapusan, dan pemilihan hosting/storage. Detail: `design-doc.md` §Arsitektur.

## 11. Asumsi, Batasan & Dependensi

### Asumsi

Semua asumsi berikut tersimpan di `brief.json`; A1–A2 berisiko tinggi dan perlu diuji sebelum klaim operasional.

| ID  | Asumsi                                                     | Risiko | Validasi                                          |
| --- | ---------------------------------------------------------- | ------ | ------------------------------------------------- |
| A1  | Masalahnya bukti chat tersebar dan rekap HR manual         | Tinggi | Uji skenario dengan HR; belum ada proses berjalan |
| A2  | ≥95% dari 20 kiriman uji tersimpan lengkap                 | Tinggi | Periksa 20 kiriman sintetis                       |
| A3  | Check-in kedua ditolak; tidak ada koreksi setelah submit   | Sedang | Konfirmasi dengan HR sebelum pilot                |
| A4  | Email/password sintetis; tanpa SSO, verifikasi, atau reset | Sedang | Uji akun karyawan dan HR                          |
| A5  | Master hanya ID, nama, email, status aktif                 | Sedang | Pemilik data menyetujui field                     |
| A6  | Waktu server UTC, tampilan Asia/Jakarta                    | Sedang | Uji timestamp lintas tanggal                      |
| A7  | Satu JPG/PNG maksimal 5 MiB                                | Sedang | Uji format dan batas ukuran                       |
| A8  | Delete karyawan = nonaktif; absensi tidak dapat diubah     | Sedang | Uji API dan riwayat                               |
| A9  | Fixture: 2 karyawan, 1 HR, 20 check-in                     | Sedang | Ulangi checklist demo                             |
| A10 | API p95 ≤2 detik pada 5 pengguna/1.000 record              | Sedang | Uji beban; bukan SLA produksi                     |
| A11 | Online-only; tanpa shift, keterlambatan, atau check-out    | Sedang | Validasi sebelum pilot                            |
| A12 | UI Indonesia; waktu Asia/Jakarta                           | Rendah | Review UI                                         |
| A13 | Bundle awal ≤500 KiB gzip                                  | Sedang | Ukur build produksi                               |
| A14 | 4 layar keyboard; kontras teks ≥4,5:1                      | Sedang | Uji keyboard dan kontras                          |

### Batasan

Web, React, NestJS, satu MySQL, satu check-in, data sintetis, dan batas 5 hari. HR hanya mengubah master; absensi tetap baca-saja. Tidak ada DB kedua atau service terpisah.

### Dependensi

Server MySQL pilihan Frans, akun konfigurasi melalui kanal aman, hosting cloud terkelola, dan storage foto privat. Provider/biaya storage perlu disetujui (O1); tidak ada HRIS.

## 12. Rabbit Holes & No-Gos

### Rabbit holes (jangan masuk tanpa keputusan sadar)

- Membuat adapter untuk lima database padahal demo hanya memakai satu MySQL.
- Memecah modul menjadi layanan jaringan terpisah, menambah message broker, observability, dan deployment tambahan.
- Menambah verifikasi wajah/GPS untuk menjawab masalah yang tidak dapat dibuktikan oleh foto satu momen.
- Memilih cloud atau object storage berbayar sebelum biaya dan kebijakan retensi disetujui.

### No-gos (dipotong dari versi ini)

Tidak ada payroll, cuti, ekspor laporan, HRIS, persetujuan manajer, check-out, shift, kalkulasi lembur, pelacakan aktivitas, data real, atau perubahan pada attendance oleh HR.

## 13. Risks & Roadmap

### Technical Risks

| #   | Risiko                                      | Kemungkinan / dampak                 | Mitigasi dan pemicu                                                                                    |
| --- | ------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| R1  | Cloud/storage foto belum dipilih            | Tinggi / tinggi                      | Putuskan provider dan biaya sebelum deploy; jika belum tersedia pada hari pertama, potong scope deploy |
| R2  | Satu foto tidak membuktikan kerja satu hari | Tinggi / tinggi                      | Sebutkan batas bukti; eskalasi bila diminta sebagai verifikasi produktivitas                           |
| R3  | Aturan duplikasi belum divalidasi HR        | Sedang / sedang                      | Konfirmasi sebelum pilot atau jika diminta check-out/koreksi                                           |
| R4  | Scope melebihi 3–5 hari                     | Sedang / tinggi                      | Pertahankan empat alur inti; hentikan fitur tambahan bila cloud belum bekerja hari ketiga              |
| R5  | Data nyata masuk tanpa retensi              | Rendah pada demo / tinggi pada pilot | Gunakan sintetis saja sampai O2 ditutup                                                                |

### Phased Rollout

| Tahap | Isi                                                                  | Syarat selesai                                                    |
| ----- | -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| MVP   | Demo login dua peran, check-in foto/waktu, CRUD master, HR view-only | 4/4 alur lulus; ≥19/20 kiriman tersimpan; 0 akses lintas karyawan |
| v1.1  | Pilot setelah storage, akses, persetujuan, dan retensi disetujui     | Kebijakan pemilik data dan hasil uji HR terdokumentasi            |
| v2.0  | Evaluasi ekspor, cuti/payroll, HRIS, dan skala organisasi            | Hasil pilot membuktikan kebutuhan dan ada pemilik operasional     |

- **Rollback:** Hentikan URL, cabut akun sintetis, dan hapus data uji sesuai persetujuan pemilik. Jangan bawa data demo ke produksi.

## 14. Pertanyaan Terbuka

| #   | Pertanyaan                                                                                                         | Dampak                                                                      | Pemilik  | Status                                        |
| --- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | -------- | --------------------------------------------- |
| O1  | Provider cloud dan penyimpanan foto privat persisten mana yang dipakai, dan apakah ada biaya yang perlu disetujui? | Tinggi: tanpa storage persisten HR tidak dapat meninjau foto setelah unggah | Frans    | Terbuka; putuskan sebelum implementasi cloud  |
| O2  | Berapa lama foto absensi boleh disimpan dan bagaimana penghapusannya sebelum pilot dengan data nyata?              | Tinggi: menentukan risiko privasi dan retensi                               | Frans/HR | Terbuka; tidak menghalangi demo data sintetis |
| O3  | Apa kalender kerja, jam kerja, toleransi keterlambatan, dan zona waktu resmi untuk versi operasional?              | Sedang: diperlukan sebelum aturan check-in dinilai sebagai kehadiran kerja  | Frans/HR | Terbuka; di luar demo check-in saja           |
