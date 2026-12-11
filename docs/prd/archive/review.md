# Red Team Review — Aplikasi Absensi Karyawan WFH

> Red team setelah draft PRD. Temuan dibedakan antara blocker untuk demo dan keputusan yang hanya wajib sebelum pilot operasional.

## Temuan

1. **Tinggi — storage foto belum dapat dieksekusi.** PRD mewajibkan HR membuka foto dari deployment cloud, tetapi provider penyimpanan privat persisten belum dipilih dan biaya belum disetujui (O1). Tanpa keputusan ini, acceptance criteria unggah/baca foto belum bisa diuji pada URL cloud. Disk lokal pada layanan terkelola dapat tidak bertahan setelah restart; persistence dan kontrol akses harus dibuktikan sebelum kriteria foto dianggap lulus. Jangan mengirim URL publik langsung ke browser.
2. **Tinggi — masalah belum terbukti sebagai proses aktif.** Jawaban intake menyebut foto/chat dan rekap manual sebagai hambatan, tetapi juga menyatakan belum ada proses berjalan. PRD sudah menandainya sebagai hipotesis; jangan mempromosikan demo sebagai solusi tervalidasi sebelum HR mencoba alurnya.
3. **Sedang — metrik dan aturan duplikasi adalah asumsi.** Ambang ≥95% dari 20 kiriman serta larangan check-in kedua belum disetujui oleh HR. Nilai ini cocok untuk uji demonstrasi, bukan SLA operasional; perubahan kebijakan dapat memengaruhi model data dan acceptance criteria. Ambang 19/20 mengizinkan satu kegagalan, sehingga kiriman yang gagal harus bisa ditelusuri pada log uji dan tidak boleh hilang tanpa status.
4. **Tinggi — foto bukan bukti kerja satu hari.** Satu gambar hanya menunjukkan satu momen dan dapat menangkap bagian rumah yang privat. PRD membatasi demo pada foto non-pribadi dan melarang klaim verifikasi produktivitas, tetapi tujuan, akses, dan retensi harus disepakati sebelum foto karyawan nyata dipakai (O2).
5. **Sedang — cakupan “CRUD” perlu dibaca bersama hak akses.** Backend diminta menunjukkan CRUD, sementara HR hanya view-only pada absensi. PRD membatasi CRUD ke master karyawan dan memakai penonaktifan, bukan hard delete; evaluator perlu menerima interpretasi ini.

## Keputusan

- Pertahankan label **Draft berbasis asumsi — belum divalidasi**; jangan gunakan untuk deployment dengan data nyata.
- Tidak ada perubahan scope diam-diam. Sebelum implementasi cloud, Frans harus menutup O1; sebelum pilot, Frans/HR harus menutup O2–O3 dan memvalidasi A1–A3.
- Validasi masalah sebaiknya dilakukan dengan HR memakai akun dan foto sintetis terlebih dahulu. Catat apakah daftar terpusat mengurangi kerja rekap yang memang ada; jangan menyimpulkan manfaat operasional dari keberhasilan API saja.
- Gate PRD dan lint lulus; gate review dapat lulus sebagai review dokumen, bukan persetujuan operasional atau keamanan produksi.
