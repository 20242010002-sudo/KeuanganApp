export const KATEGORI_KELUAR = ['Makanan', 'Transportasi', 'Tagihan', 'Belanja', 'Hiburan', 'Lainnya'];
export const KATEGORI_MASUK = ['Gaji', 'Bonus', 'Lainnya'];

export const WARNA_KATEGORI = {
  Makanan: '#F59E0B',
  Makan: '#F59E0B',
  Transportasi: '#3B82F6',
  Transport: '#3B82F6',
  Tagihan: '#8B5CF6',
  Belanja: '#EC4899',
  Hiburan: '#14B8A6',
  Lainnya: '#64748B',
  Gaji: '#10B981',
  Bonus: '#0F4C5C',
};

export const IKON_KATEGORI = {
  Makanan: '🍽️',
  Makan: '🍽️',
  Transportasi: '🚗',
  Transport: '🚗',
  Tagihan: '🧾',
  Belanja: '🛍️',
  Hiburan: '🎬',
  Lainnya: '✨',
  Gaji: '💼',
  Bonus: '🎁',
};

export function normalisasiKategori(kategori) {
  if (kategori === 'Makan') return 'Makanan';
  if (kategori === 'Transport') return 'Transportasi';
  return kategori;
}

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const dua = (n) => String(n).padStart(2, '0'); // 5 -> '05' (mirip str(5).zfill(2))

// Bulan disimpan sebagai teks 'YYYY-MM', contoh '2026-11'
export function bulanIni() {
  const d = new Date();
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}`;
}

export function hariIni() {
  return `${bulanIni()}-${dua(new Date().getDate())}`;
}

export function labelBulan(ym) {
  const [tahun, bulan] = ym.split('-');
  return `${NAMA_BULAN[Number(bulan) - 1]} ${tahun}`;
}

// selisih = +1 (bulan depan) atau -1 (bulan lalu)
export function geserBulan(ym, selisih) {
  const [tahun, bulan] = ym.split('-').map(Number);
  const d = new Date(tahun, bulan - 1 + selisih, 1);
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}`;
}

// 1500000 -> 'Rp 1.500.000'
export function rupiah(angka) {
  return 'Rp ' + String(Math.round(angka)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
