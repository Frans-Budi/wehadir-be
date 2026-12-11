# Kritik Awal — Aplikasi Absensi Karyawan WFH

## Yang saya tangkap

Kamu ingin aplikasi web untuk karyawan WFH: karyawan login, mengirim absensi dengan waktu dan foto, sementara HR mengelola data karyawan dan hanya melihat kiriman absensi. Spesifikasi juga menetapkan React, NestJS, pilihan database tertentu, konsep microservices, dan target pengerjaan 3–5 hari. Batas peran karyawan dan HR sudah cukup jelas untuk memulai.

## Yang perlu dikritisi

- **Permintaan vs kebutuhan:** yang diminta adalah absensi dengan foto; kebutuhan sebenarnya adalah bukti kehadiran yang cukup tepercaya tanpa mengawasi karyawan secara berlebihan. Foto hanya membuktikan satu momen, bukan bahwa karyawan bekerja sepanjang hari.
- **Asumsi paling berisiko:**
  1. Belum jelas apakah absensi berarti check-in saja atau check-in dan check-out, serta bagaimana jam kerja dan keterlambatan dihitung.
  2. Belum diputuskan apakah waktu dari server plus foto sudah cukup sebagai bukti, dan bagaimana foto dilindungi serta disimpan.
  3. Target 3–5 hari diasumsikan untuk demo/ujian keterampilan, bukan sistem produksi yang harus siap dipakai perusahaan.
- **Lingkup yang tampak lebih besar dari yang kamu sadari:** login, hak akses, data karyawan, unggah dan penyimpanan foto, riwayat absensi, API, validasi, dan pengujian sudah merupakan satu produk full-stack. Jika “bisa terhubung ke database apa pun” dan “microservices” berarti wajib mendukung banyak database serta infrastruktur microservices sungguhan, itu berbenturan dengan target 3–5 hari. Kita perlu membedakan kebutuhan demonstrasi teknis dari kebutuhan produk.

## Yang saya sarankan TIDAK dibangun dulu

- Pengenalan wajah, GPS, atau pelacakan aktivitas—menambah risiko privasi tanpa membuktikan kerja satu hari penuh.
- Payroll, cuti, dan otomatisasi shift—belum diperlukan untuk alur absensi dasar.
- Dukungan banyak database dan platform microservices penuh—pilih satu database dan arsitektur yang proporsional, kecuali ini memang syarat penilaian.
