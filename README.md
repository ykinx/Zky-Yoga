# 🧘 PranaFlow Yoga Studio - Platform Manajemen & Member

Aplikasi web modern dan komprehensif untuk operasional usaha studio yoga, dilengkapi dengan kontrol multi-role (**Admin**, **Tutor/Instruktur**, dan **Member**), kuota 10 kelas reguler per bulan, generate QR code absensi dinamis (sesi pagi dan sore terpisah), serta otomatisasi perhitungan kompensasi kelas yang dibatalkan.

---

## 🌟 Fitur Utama Sesuai Kebutuhan

### 1. Fitur Admin
- **Dashboard Admin**:
  - Ringkasan jumlah member (Total, Aktif, Expired, Non-aktif).
  - Informasi membership aktif & sisa kuota reguler studio.
  - Ringkasan kehadiran kelas (pemakaian kuota reguler vs kompensasi).
  - Status kelas berlangsung, selesai, dan dibatalkan.
  - Ringkasan kuota kompensasi member yang masih aktif.
- **Manajemen Member**:
  - Tambah member baru dengan kuota awal & pilihan durasi membership.
  - Ubah data member & kelola status (Aktif, Non-aktif, Expired).
  - Pencarian dan filter status interaktif.
  - Modal riwayat kehadiran detail setiap member.
  - Arsipkan atau pulihkan akun member tanpa menghapus riwayat absensi dan kompensasi.
- **Manajemen Membership**:
  - Aktivasi dan perpanjangan membership (+1 bulan & reset 10 kuota).
  - Atur tanggal kedaluwarsa membership.
  - Pengelolaan kuota 10 kelas reguler per bulan.
  - Pemantauan sisa kuota reguler & kompensasi.
  - Penyesuaian kuota manual administratif dengan alasan wajib, audit server, dan perubahan atomik; kuota kompensasi manual memiliki masa berlaku 60 hari.
- **Manajemen Jadwal Kelas**:
  - Jadwal kelas tetap Senin–Jumat dengan sesi Pagi dan Sore.
  - Penentuan tutor / instruktur dari profil di koleksi Firestore `tutors`, ruangan, level, dan kapasitas maksimal.
  - Tampilan kalender mingguan visual interaktif.
  - Tambah, edit, dan hapus jadwal sesi.
  - Kalender hari libur; sesi baru tidak dapat dibuat pada tanggal yang ditandai libur.
  - Sesi yang sudah dibuat pada hari libur tetap perlu dibatalkan secara manual.
- **Generate QR Code**:
  - Generator QR Code otomatis per sesi tanggal.
  - Token QR sesi pagi dan sore dibuat terpisah dan unik.
  - Tombol kontrol aktivasi (Buka Absensi) dan penutupan (Tutup Sesi QR).
  - Mode Layar Penuh Kios Studio (untuk tablet / layar resepsionis) dengan jam digital dan live headcount peserta.
- **Manajemen Absensi**:
  - Pemantauan live headcount peserta per sesi vs kapasitas ruangan.
  - Rekap daftar member yang hadir, jam scan, dan jenis kuota yang terpotong.
  - Fitur bantuan Absensi Manual oleh Admin jika smartphone member mengalami kendala.
  - Filter laporan berdasarkan rentang tanggal dan ekspor CSV.
- **Activity Log & Notifikasi**:
  - Catatan server berisi pelaku, waktu, dan aktivitas penting pada member, sesi, jadwal, absensi, serta hari libur.
  - Notifikasi dalam aplikasi untuk membership yang akan berakhir, kuota rendah, pembatalan kelas, dan kompensasi.
  - Riwayat kompensasi dibaca dari Firestore; pembatalan sesi mencatat kompensasi, perubahan kuota, status QR, dan audit dalam satu transaksi.
- **Manajemen Pembatalan Kelas**:
  - Form pembatalan sesi kelas dengan pencatatan alasan lengkap.
  - Penandaan sesi terdampak.
  - **Otomatisasi Kompensasi:** Sistem secara otomatis menghitung dan memberikan +1 kuota kompensasi (berlaku 60 hari) kepada seluruh member aktif.
  - Pencatatan pembatalan dan kompensasi berlangsung atomik; satu transaksi mendukung maksimal 249 member aktif.

---

### 2. Fitur Tutor
- **Dashboard Tutor**:
  - Melihat jadwal mengajar khusus tutor yang sedang aktif.
  - Melihat sesi pagi dan sore serta status sesi (Terjadwal, Berlangsung, Dibatalkan, Selesai).
  - Informasi detail kelas, ruangan, level, dan instruktur.
- **Daftar Kehadiran Live**:
  - Memantau member yang melakukan absensi pada kelas tanggung jawab tutor secara real-time.
  - Memantau kapasitas kelas terkini.
  - Fitur bantuan absensi manual oleh tutor saat member berada di studio.
- **Pembatalan Kelas oleh Tutor**:
  - Tutor dapat membatalkan kelas yang diampunya jika berhalangan.
  - Pengisian alasan pembatalan yang transparan.

---

### 3. Fitur Member
- **Dashboard Member**:
  - Status membership aktif beserta masa berlaku dan sisa hari.
  - Kartu kuota visual: Jatah **10 Kuota Reguler / Bulan** (dengan progress bar) dan **Kuota Kompensasi Tambahan**.
  - Informasi kelas yang berlangsung hari ini (Pagi & Sore).
- **Absensi QR Code**:
  - Pemindai kamera smartphone langsung.
  - Mode Simulasi 1-Click Scan Studio / input token QR resepsionis.
  - Otomatis memvalidasi token, memastikan sesi aktif, memeriksa membership, dan mencegah absensi ganda.
  - Kuota otomatis terpotong seketika (prioritas reguler, lalu kompensasi).
  - Pemotongan kuota dan penyimpanan absensi dilakukan atomik; kompensasi kedaluwarsa tidak dapat digunakan.
- **Jadwal Kelas Mingguan**:
  - Melihat kalender kelas Senin–Jumat, jam sesi pagi dan sore, ruangan, dan profil tutor.
- **Riwayat Kehadiran**:
  - Daftar riwayat seluruh kelas yang pernah dihadiri, tanggal, jam scan, dan jenis kuota yang terpakai.
- **Kompensasi Kelas**:
  - Melihat saldo kuota kompensasi aktif.
  - Mengetahui asal-usul kompensasi (alasan pembatalan sesi mana).
  - Masa berlaku kuota kompensasi (60 hari).
  - Otomatisasi penggunaan kuota kompensasi ketika kuota reguler bulanan habis.

---

### 4. 8 Fitur Sistem Otomatis
1. **Otomatisasi Kuota:** Mengurangi kuota secara otomatis seketika kehadiran dikonfirmasi.
2. **Reset Kuota Bulanan:** Memberikan kembali 10 kuota reguler setiap awal bulan.
3. **Kedaluwarsa Kuota:** Menghapus sisa kuota reguler pada akhir bulan.
4. **Perhitungan Kompensasi:** Otomatis menghitung dan menerbitkan kuota kompensasi saat kelas dibatalkan.
5. **Validasi QR Dinamis:** Memastikan token QR cocok dengan sesi dan jam kelas (Pagi & Sore tidak tertukar).
6. **Pencegahan Absensi Ganda:** Member tidak bisa absen dua kali pada sesi yang sama.
7. **Validasi Membership:** Memastikan membership berstatus aktif dan belum expired sebelum absen.
8. **Hak Akses Pengguna (RBAC):** Memisahkan hak akses Admin, Tutor, dan Member secara independen dengan switcher persona instan.

---

## 🚀 Cara Menjalankan Website

1. **Konfigurasikan Firebase Admin** di `.env.local` untuk API pendaftaran:
   ```dotenv
   FIREBASE_PROJECT_ID=your-firebase-project-id
   FIREBASE_CLIENT_EMAIL=firebase-adminsdk-...@your-firebase-project-id.iam.gserviceaccount.com
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   ```
   Gunakan nilai dari service account Firebase/GCP yang sesuai dengan project tersebut. Aktifkan juga **Cloud Firestore API** di Google Cloud Console. Service account perlu peran **Firebase Authentication Admin** dan **Cloud Datastore User** agar API dapat mengelola akun serta membuat profil Firestore. `FIREBASE_PRIVATE_KEY` harus merupakan private key lengkap; simpan newline sebagai `\n` jika nilainya satu baris. Jangan gunakan kredensial Admin di variabel `NEXT_PUBLIC_*` atau commit `.env.local`. Restart server setelah mengubah konfigurasi.
2. **Aktifkan Firebase Authentication:** Di Firebase Console, pilih project yang sama, buka **Build → Authentication → Sign-in method**, lalu aktifkan **Email/Password**. Pendaftaran publik membuat profil member awal dengan status nonaktif dan tanpa kuota; Admin perlu mengaktifkan membership.
3. **Jalankan Development Server:**
   ```bash
   npm run dev
   ```
4. Buka browser di:
   ```
   http://localhost:3000
   ```
5. Gunakan **Role Switcher** di navigasi atas untuk berpindah instan antara **Admin**, **Tutor**, dan **Member** untuk mencoba semua alur skenario.

### Alur Membuat QR Absensi

1. Di dashboard Admin, buat jadwal kelas terlebih dahulu melalui **Manajemen Jadwal**.
2. Buka **Generate QR Code** dan pilih kelas pada dropdown. Tanggal otomatis mengikuti hari ini; sesi dan token QR dibuat untuk kelas pilihan.
3. Klik **Buka Absensi QR** pada sesi yang ingin digunakan. Sesi dan riwayat dari tanggal sebelumnya tetap tersimpan.
# Zky-Yoga
