import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { bulanIni, geserBulan } from '../utils';

const TransaksiContext = createContext(null);

export function TransaksiProvider({ children }) {
  const db = useSQLiteContext();
  const [bulan, setBulan] = useState(bulanIni());
  const [daftar, setDaftar] = useState([]);
  const [anggaran, setAnggaran] = useState([]);
  const [saldoTotal, setSaldoTotal] = useState(0);

  const muat = useCallback(async () => {
    const [baris, batas, saldo] = await Promise.all([
      db.getAllAsync(
        'SELECT * FROM transaksi WHERE substr(tanggal, 1, 7) = ? ORDER BY tanggal DESC, id DESC',
        [bulan]
      ),
      db.getAllAsync('SELECT * FROM anggaran WHERE bulan = ? ORDER BY kategori', [bulan]),
      db.getFirstAsync(
        "SELECT COALESCE(SUM(CASE WHEN jenis = 'masuk' THEN jumlah ELSE -jumlah END), 0) AS total FROM transaksi"
      ),
    ]);
    setDaftar(baris);
    setAnggaran(batas);
    setSaldoTotal(saldo?.total ?? 0);
  }, [db, bulan]);

  useEffect(() => {
    muat();
  }, [muat]);

  async function tambah(data) {
    await db.runAsync(
      'INSERT INTO transaksi (jenis, jumlah, kategori, catatan, tanggal) VALUES (?, ?, ?, ?, ?)',
      [data.jenis, data.jumlah, data.kategori, data.catatan, data.tanggal]
    );
    const bulanBaru = data.tanggal.slice(0, 7);
    if (bulanBaru === bulan) await muat();
    else setBulan(bulanBaru);
  }

  async function ubah(id, data) {
    await db.runAsync(
      'UPDATE transaksi SET jenis = ?, jumlah = ?, kategori = ?, catatan = ?, tanggal = ? WHERE id = ?',
      [data.jenis, data.jumlah, data.kategori, data.catatan, data.tanggal, id]
    );
    const bulanBaru = data.tanggal.slice(0, 7);
    if (bulanBaru === bulan) await muat();
    else setBulan(bulanBaru);
  }

  async function hapus(id) {
    await db.runAsync('DELETE FROM transaksi WHERE id = ?', [id]);
    await muat();
  }

  async function aturAnggaran(kategori, batas) {
    if (batas > 0) {
      await db.runAsync(
        'INSERT INTO anggaran (bulan, kategori, batas) VALUES (?, ?, ?) ON CONFLICT(bulan, kategori) DO UPDATE SET batas = excluded.batas',
        [bulan, kategori, batas]
      );
    } else {
      await db.runAsync('DELETE FROM anggaran WHERE bulan = ? AND kategori = ?', [bulan, kategori]);
    }
    await muat();
  }

  async function simpanAnggaran(daftarBatas) {
    for (const { kategori, batas } of daftarBatas) {
      if (batas > 0) {
        await db.runAsync(
          'INSERT INTO anggaran (bulan, kategori, batas) VALUES (?, ?, ?) ON CONFLICT(bulan, kategori) DO UPDATE SET batas = excluded.batas',
          [bulan, kategori, batas]
        );
      } else {
        await db.runAsync('DELETE FROM anggaran WHERE bulan = ? AND kategori = ?', [bulan, kategori]);
      }
    }
    await muat();
  }

  async function ambilSemuaBulan() {
    return db.getAllAsync(
      'SELECT * FROM transaksi WHERE substr(tanggal, 1, 7) = ? ORDER BY tanggal ASC, id ASC',
      [bulan]
    );
  }

  const nilai = {
    bulan,
    daftar,
    anggaran,
    saldoTotal,
    muat,
    tambah,
    ubah,
    hapus,
    aturAnggaran,
    simpanAnggaran,
    ambilSemuaBulan,
    bulanLalu: () => setBulan((sekarang) => geserBulan(sekarang, -1)),
    bulanDepan: () => setBulan((sekarang) => geserBulan(sekarang, 1)),
  };

  return <TransaksiContext.Provider value={nilai}>{children}</TransaksiContext.Provider>;
}

export function useTransaksi() {
  return useContext(TransaksiContext);
}