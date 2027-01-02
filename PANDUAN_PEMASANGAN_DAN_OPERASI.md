# Panduan Pemasangan & Operasi Website Madrasah MI Tsamrotul Huda

Website ini berupa **1 file statis (`index.html`)** tanpa perlu hosting PHP/MySQL. Semua formulir publik terhubung ke **Google Sheets & Google Drive** melalui **Google Apps Script**.

---

## 1. Isi Folder Proyek

- `index.html` — Website utama yang **sudah dioptimasi** (ukuran turun dari `2,85 MB` → `2,3 MB` dengan menghapus duplikasi logo base64 ~567 KB) dan **sudah diperbaiki** agar semua formulir publik bisa mengirim data online ke Google Sheet.
- `PANDUAN_PEMASANGAN_DAN_OPERASI.md` — Panduan lengkap ini.

### Perbaikan yang Sudah Diterapkan di `index.html`
1. **Form PPDB (`#ppdb-form`)**: tetap mengirim berkas ke Google Drive & data ke Google Sheet secara otomatis. Fitur **Cek Status PPDB** sekarang juga otomatis mencari ke Google Sheet jika wali murid membuka dari HP berbeda.
2. **Form Pendaftaran Kegiatan**: sekarang **otomatis mengirim data ke Google Sheet** (`action: log_kegiatan`) saat dikirim, lengkap dengan banner status pengiriman. Fitur **Cek Status Kegiatan** juga otomatis menarik data terbaru dari Google Sheet lintas perangkat.
3. **Form Lapor Prestasi**: sekarang **otomatis mengunggah foto/sertifikat ke Google Drive dan menyimpan data ke Google Sheet**, lengkap dengan banner status pengiriman (mendukung `log_prestasi` maupun fallback aman `readAll` + gabung + `sync_all_prestasi` agar tidak menimpa data lama).
4. **Form Data Alumni**: sudah terpasang ke `alumni_gas_url` dan mengirim otomatis ke Google Sheet (kompatibel dengan kedua versi Apps Script Alumni: `log_alumni` maupun format flat `payload.nama`).
5. **Sinkronisasi Otomatis 2 Arah (Tanpa Klik Kirim/Tarik)**:
   - Setiap kali ada perubahan di Panel Admin (PPDB, Kegiatan, Prestasi, Siswa & Absensi, Alumni), data **otomatis dikirim ke Google Sheet** dalam ~2 detik.
   - Panel Admin otomatis menarik data terbaru dari Google Sheet saat halaman dibuka, saat pindah tab, saat tab browser aktif kembali, dan setiap **45 detik**.
6. **Tombol "Buka Google Sheet" Langsung**:
   - Di bagian atas setiap tab Admin sekarang tersedia **bar status sinkron otomatis** beserta tombol hijau **Buka Google Sheet** langsung menuju spreadsheet **PPDB**, **Kegiatan**, **Prestasi**, dan **Siswa & Absensi** yang sudah aktif (URL spreadsheet tertanam langsung di `index.html`).
   - Untuk **Alumni**, karena endpoint Apps Script Alumni yang aktif saat ini belum mengembalikan `sheet_url`, cukup tempel 1x link `https://docs.google.com/spreadsheets/d/...` pada menu **Super Admin → 5. Tautan Apps Script Khusus Alumni → Link Google Sheet Alumni** agar tombol **Buka Google Sheet Alumni** ikut aktif.
7. **Auto-Sync Penuh Semua Perangkat (Nama, Logo, Foto, Banner, Tema, Guru, Pengumuman, dll.)**:
   - **WAJIB 1× UPDATE APPS SCRIPT TERPADU:** Buka Google Sheet backend terpadu Anda → **Ekstensi → Apps Script** → ganti semua kode dengan isi file **`Script_Terpadu_AutoSync.gs`** (ada di folder ini) → **Simpan (Ctrl+S)** → **Terapkan (Deploy) → Kelola deployment → Edit (ikon pensil) → Versi baru (New version) → Terapkan**. URL `/exec` **tidak berubah**.
   - **Kenapa wajib?** Script lama hanya bisa menyimpan maksimal `50.000` karakter per sel, sehingga saat Admin mengunggah **logo, foto kepala madrasah, banner hero, foto struktur organisasi, atau foto guru**, data foto terpotong/gagal tersimpan. `Script_Terpadu_AutoSync.gs` memotong data otomatis per `40.000` karakter (tanpa batas ukuran gambar) dan memakai `getVersion` ringan (~60 byte) sehingga **semua HP/laptop pengunjung & admin** yang sedang membuka web otomatis menerima perubahan dalam **±15 detik** (atau langsung saat membuka/fokus tab) tanpa mengganggu pengguna yang sedang mengetik di formulir.
8. **Ekspor Prestasi Khusus Admin**: tombol **Excel**, **PDF**, dan fungsi ekspor/impor **JSON** Prestasi disembunyikan & dikunci agar hanya bisa diakses saat sudah login sebagai **Admin**.

---

## 2. Status Koneksi Google Apps Script Saat Dicek

| Modul | Status Saat Ini | Keterangan |
|---|---|---|
| **PPDB** (`gas_webhook_url`) | **Aktif (HTTP 200)** | Sheet: `PPDB MI` |
| **Pendaftaran Kegiatan** (`kegiatan_gas_url`) | **Aktif (HTTP 200)** | Sheet: `PENDAFTARAN KEGIATAN` |
| **Prestasi Siswa** (`sheetApiUrl`) | **Aktif (HTTP 200)** | Sheet: `PRESTASI` |
| **Siswa & Absensi** (`siswa_gas_url`) | **Aktif (HTTP 200)** | Sheet: `SISWA DAN ABSENSI` |
| **Unified Backup/Sync** (`unified_gas_url`) | **Aktif (HTTP 200 — Auto-Sync Chunked)** | `Script_Terpadu_AutoSync.gs` sudah terpasang & live |
| **Data Alumni** (`alumni_gas_url` & `alumni_sheet_url`) | **Aktif (HTTP 200)** | Sudah dipasang di `index.html` (`rows: []`) |

---

## 3. Cara Meng-online-kan Website (Gratis)

### Opsi A — GitHub Pages (Direkomendasikan untuk permanen)
1. Login/buat akun di https://github.com.
2. Klik **New repository**:
   - Nama bebas, misal: `web-mi-tsamrotul-huda`
   - Visibility: **Public**
   - Klik **Create repository**
3. Klik **Add file → Upload files**, lalu tarik/pilih file **`index.html`** dari folder ini.
4. Klik **Commit changes**.
5. Buka tab **Settings → Pages**.
6. Pada bagian **Build and deployment**:
   - Source: `Deploy from a branch`
   - Branch: `main`, folder: `/ (root)`
   - Klik **Save**.
7. Tunggu 1–2 menit lalu refresh halaman Settings → Pages. Link website akan muncul:
   `https://<username>.github.io/web-mi-tsamrotul-huda/`

> **Saat memperbarui website nanti:** cukup buka repo → klik **Add file → Upload files** → unggah `index.html` baru → **Commit changes**.

### Opsi B — Netlify Drop (Paling cepat untuk uji coba)
1. Buka https://app.netlify.com/drop dan login gratis.
2. Tarik (drag & drop) **folder** yang berisi `index.html`.
3. Website langsung online dengan link `https://nama-acak.netlify.app` (bisa diganti di *Site configuration → Change site name*).

---

## 4. Cara Memasang Form Alumni agar Masuk Google Sheet Otomatis

1. Masuk ke website → klik tombol **Admin** → login menggunakan akun Admin/Super Admin.
2. Buka menu **Super Admin → Pengaturan Apps Script → 5. Tautan Apps Script Khusus Alumni**.
3. Klik tombol **Unduh / Salin Kode Apps Script Alumni**.
4. Buat Google Sheet baru di Google Drive (misal: `DATA ALUMNI MI`).
5. Di Google Sheet tersebut, klik **Ekstensi → Apps Script**.
6. Hapus kode bawaan, tempel kode yang sudah disalin, tekan **Ctrl+S** (Simpan).
7. Klik **Terapkan (Deploy) → Deployment baru (New deployment)**.
   - Jenis: **Aplikasi Web (Web app)**
   - Jalankan sebagai (*Execute as*): **Saya (Me)**
   - Yang memiliki akses (*Who has access*): **Siapa saja (Anyone)**
   - Klik **Terapkan** → izinkan akses Google (*Authorize access*).
8. Salin URL Web App yang berakhiran **`/exec`**.
9. Kembali ke website → menu **Super Admin → 5. Tautan Apps Script Khusus Alumni**:
   - Tempel URL ke kolom **URL Web App Apps Script Alumni (`/exec`)**.
   - Klik **Simpan Alumni** → klik **Uji**.
10. **PENTING untuk publik!** Agar URL Alumni ini otomatis aktif di HP semua pengunjung (bukan hanya di browser Admin), buka `index.html` di Notepad/VS Code, cari baris:
    ```js
    alumni_gas_url: '',
    ```
    Isi dengan URL `/exec` tadi, simpan, lalu unggah ulang `index.html` ke GitHub Pages / Netlify.

> **Catatan opsional untuk Prestasi:** Script Prestasi yang aktif saat ini sudah bisa menerima kiriman publik lewat fallback aman. Jika ingin lebih cepat dan ringan (append 1 baris langsung tanpa baca semua baris), salin ulang kode terbaru dari tombol **Salin Script Prestasi** di menu Admin (sudah mendukung `action: 'log_prestasi'`), tempel ke Apps Script Sheet `PRESTASI`, lalu lakukan **Deploy → Manage deployments → Edit → New version → Deploy** (agar URL `/exec` tidak berubah).

---

## 5. Checklist Wajib Sebelum Disebarkan ke Wali Murid

Masuk ke **Admin → Pengaturan Website** dan perbarui data yang masih placeholder:
- [ ] **Nomor WhatsApp panitia** (saat ini masih `6281234567890`)
- [ ] **Nomor Telepon madrasah** (saat ini masih `(0291) 555-0192`)
- [ ] **Email madrasah** (saat ini masih `ppdb@sdislammalhikmah.sch.id`)
- [ ] **Nama Kepala Madrasah** (saat ini masih `Dr. H. Ahmad Fauzi, M.Pd.I`)
- [ ] **Jadwal Gelombang & Kuota PPDB** sesuai tahun ajaran aktif
- [ ] **Password Admin** — segera ubah dari panel **Super Admin → Manajemen Akun**
  > **Catatan keamanan:** Karena website ini murni file HTML sisi klien (tanpa backend server pribadi), password default awal tertulis di dalam kode (`AdminPPDB2026!`). Pastikan **tidak** memakai password yang sama dengan akun Gmail/Google Drive madrasah, dan batasi penyebaran akun admin hanya untuk panitia resmi.
- [ ] **Lakukan tes kirim 1 data dummy** pada masing-masing form dari HP berbeda (bukan laptop Admin):
  1. Tes **Form PPDB** → cek baris baru di Sheet `PPDB MI` & file di Google Drive.
  2. Tes **Cek Status PPDB** pakai Nomor Registrasi + Kode Akses dari HP lain.
  3. Tes **Form Kegiatan** → cek baris baru di Sheet `PENDAFTARAN KEGIATAN`.
  4. Tes **Form Prestasi** → cek baris baru di Sheet `PRESTASI` & status *Menunggu* di Admin.
  5. Tes **Form Alumni** (jika sudah pasang `alumni_gas_url`) → cek baris baru di Sheet Alumni.
  6. Setelah tes selesai, hapus baris dummy tersebut dari Google Sheet.

---

## 6. Panduan Operasi Sehari-Hari

### A. Untuk Wali Murid / Pengunjung
- **Daftar PPDB:** Menu *Pendaftaran* → isi 4 tahap formulir → unggah berkas (Foto maks. 20 MB, PDF maks. 5 MB) → klik *Kirim Pendaftaran* → tunggu pesan **berhasil tersimpan di Google Sheet** → simpan/cetak **Nomor Registrasi & Kode Akses**.
- **Cek Status PPDB:** Menu *Cek Status* → masukkan Nomor Registrasi + Kode Akses → otomatis mencari ke Google Sheet bila dari perangkat lain.
- **Daftar Kegiatan:** Menu *Pendaftaran → Formulir Pendaftaran Kegiatan* → isi data → kirim → simpan nomor `KEG-...`.
- **Lapor Prestasi:** Menu *Prestasi → Lapor Prestasi Baru* → isi data & unggah bukti → kirim (tampil dengan status *Menunggu* sampai disetujui Admin).
- **Isi Data Alumni:** Menu *Alumni → Isi Formulir Alumni* (No HP, Cita-Cita, Pesan & Kesan bersifat privat dan hanya muncul di menu Admin).

### B. Untuk Panitia / Admin
- **Login Admin:** Klik tombol **Admin** di pojok kanan atas.
- **Memeriksa Pendaftar PPDB Baru:** Buka tab *Data Pendaftar* → klik tombol **Tarik / Sinkron dari Google Sheet** untuk memastikan semua pendaftar terbaru tampil. Klik detail → ubah status (*Menunggu Verifikasi / Diterima / Perbaikan Berkas / Ditolak*) + catatan panitia → simpan → **dorong/sync ke Google Sheet** agar wali murid bisa melihat status terbaru lewat menu *Cek Status*.
- **Verifikasi Prestasi:** Buka tab *Prestasi* → tarik data dari Sheet → ubah status menjadi **Terverifikasi** → klik **Kirim Web → Sheet**.
- **Kelola Kegiatan:** Buka tab *Pendaftaran Kegiatan* → sub-tab *Data Pendaftar* untuk lihat/export, *Atur Formulir* untuk tambah/ubah pertanyaan.
- **Backup Berkala:** Buka tab **Super Admin → Backup & Sinkronisasi** secara berkala (misal seminggu sekali) dan ekspor file rekap Excel/CSV untuk arsip lokal.

---

## 7. Solusi Masalah Umum (Troubleshooting)

| Masalah | Penyebab Umum | Solusi |
|---|---|---|
| Muncul pesan *gagal mengirim ke Google Sheet* | Deployment Apps Script belum diset **Anyone** atau kuota Google Drive penuh | Buka Apps Script → *Deploy → Manage deployments* → pastikan *Who has access* = **Anyone** |
| Perubahan pengaturan website tidak muncul di HP wali murid | Perubahan di menu Admin tersimpan di `localStorage` browser Admin kecuali disinkronkan / diubah di `index.html` | Klik **Sinkron / Simpan ke Unified Sheet** di Super Admin, atau ubah nilai default di `DEFAULT_DB.settings` pada `index.html` lalu upload ulang |
| Wali murid tidak bisa cek status PPDB | Status di web masih versi lama sebelum panitia sync | Di Admin pastikan sudah menekan **Simpan/Kirim ke Sheet**, dan wali murid sudah menekan tombol **Periksa Status** lagi |
| Gambar/file PPDB lambat terunggah | Sinyal lemah atau file terlalu besar | Minta tunggu sampai banner biru berubah hijau (*berhasil tersimpan*), jangan tutup halaman selama proses upload |
| Website lambat dibuka di HP | File berisi base64 logo & banner ~2,3 MB | Wajar untuk sekali buka pertama; browser akan menyimpannya di cache. Jika ingin lebih ringan lagi, gambar banner bisa dipisah menjadi file `.jpg` terpisah |
