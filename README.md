# KeuanganApp

Aplikasi pencatatan keuangan pribadi berbasis **React Native dan Expo**. KeuanganApp membantu mencatat pemasukan, pengeluaran, anggaran kategori, dan melihat ringkasan keuangan berdasarkan bulan.

## Tampilan Aplikasi

### Beranda

<p align="center">
  <img src="assets/screenshots/beranda.svg.jpeg" alt="Tampilan beranda KeuanganApp" width="320">
</p>

### Tambah Transaksi

<p align="center">
  <img src="assets/screenshots/tambah.svg.jpeg" alt="Tampilan tambah transaksi KeuanganApp" width="320">
</p>

## Fitur

- Ringkasan total saldo, pemasukan, dan pengeluaran
- Pencatatan pemasukan dan pengeluaran
- Pilihan kategori transaksi
- Edit dan hapus transaksi
- Pencarian serta filter transaksi
- Grafik pengeluaran berdasarkan kategori
- Anggaran bulanan untuk setiap kategori
- Peringatan saat anggaran mendekati atau melewati batas
- Navigasi data berdasarkan bulan
- Ekspor riwayat transaksi ke file CSV
- Penyimpanan lokal menggunakan SQLite

## Teknologi

- React Native
- Expo SDK 58
- React 19
- React Navigation
- Expo SQLite
- Expo File System
- Expo Sharing
- React Native SVG

## Struktur Folder

```text
KeuanganApp/
├── App.js
├── app.json
├── db.js
├── utils.js
├── context/
│   └── TransaksiContext.js
├── screens/
│   ├── Beranda.js
│   └── Tambah.js
└── assets/
    └── screenshots/
```

## Menjalankan Proyek

### 1. Masuk ke folder proyek

```powershell
cd "KeuanganApp"
```

### 2. Pasang dependencies

```powershell
npm install
```

### 3. Jalankan aplikasi

```powershell
npx expo start
```

Kemudian pilih:

- Tekan `a` untuk menjalankan Android Emulator
- Tekan `w` untuk menjalankan versi web
- Scan QR Code menggunakan **Expo Go** pada perangkat Android atau iOS

## Penyimpanan Data

Aplikasi menggunakan database SQLite lokal bernama `keuangan.db`.

Data yang disimpan meliputi:

- Jenis transaksi
- Jumlah transaksi
- Kategori
- Catatan
- Tanggal
- Anggaran berdasarkan bulan dan kategori

## Lisensi

Proyek ini menggunakan lisensi yang tersedia pada file `LICENSE`.
