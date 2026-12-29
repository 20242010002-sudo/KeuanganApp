import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Circle } from 'react-native-svg';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useTransaksi } from '../context/TransaksiContext';
import {
  IKON_KATEGORI,
  KATEGORI_KELUAR,
  WARNA_KATEGORI,
  labelBulan,
  normalisasiKategori,
  rupiah,
} from '../utils';

const WARNA = {
  primary: '#0F4C5C',
  background: '#F4F6F9',
  text: '#1E293B',
  muted: '#64748B',
  income: '#10B981',
  expense: '#EF4444',
  amber: '#F59E0B',
};

function DonutChart({ data, total, selectedCategory, onSelect }) {
  const size = 178;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const selectedAmount = data.find(([kategori]) => kategori === selectedCategory)?.[1];
  let offset = 0;

  if (!data.length || total <= 0) {
    return (
      <View style={styles.chartEmpty}>
        <Text style={styles.chartEmptyIcon}>◌</Text>
        <Text style={styles.chartEmptyText}>Grafik akan tampil saat ada pengeluaran.</Text>
      </View>
    );
  }

  return (
    <View style={styles.chartWrap}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke="#E9EEF2" strokeWidth={strokeWidth} fill="none" />
        {data.map(([kategori, jumlah]) => {
          const length = (jumlah / total) * circumference;
          const circle = (
            <Circle
              key={kategori}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={WARNA_KATEGORI[kategori] ?? '#64748B'}
              strokeWidth={strokeWidth}
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              opacity={selectedCategory && selectedCategory !== kategori ? 0.35 : 1}
              onPress={() => onSelect(selectedCategory === kategori ? null : kategori)}
              fill="none"
              rotation={-90}
              origin={`${size / 2}, ${size / 2}`}
            />
          );
          offset += length;
          return circle;
        })}
      </Svg>
      <View style={styles.chartCenter}>
        <Text style={styles.chartCenterLabel} numberOfLines={1}>{selectedCategory ?? 'Pengeluaran'}</Text>
        <Text style={styles.chartCenterValue}>{rupiah(selectedAmount ?? total)}</Text>
      </View>
    </View>
  );
}

export default function Beranda({ navigation }) {
  const {
    bulan,
    daftar,
    anggaran,
    saldoTotal,
    muat,
    hapus,
    bulanLalu,
    bulanDepan,
    simpanAnggaran,
    ambilSemuaBulan,
  } = useTransaksi();
  const [pencarian, setPencarian] = useState('');
  const [filterJenis, setFilterJenis] = useState('semua');
  const [modalAnggaran, setModalAnggaran] = useState(false);
  const [nilaiAnggaran, setNilaiAnggaran] = useState({});
  const [kategoriGrafikAktif, setKategoriGrafikAktif] = useState(null);

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat])
  );

  useEffect(() => {
    if (modalAnggaran) {
      const tersimpan = Object.fromEntries(anggaran.map((item) => [item.kategori, String(item.batas)]));
      setNilaiAnggaran(tersimpan);
    }
  }, [modalAnggaran, anggaran]);

  const pengeluaran = useMemo(() => daftar.filter((item) => item.jenis === 'keluar'), [daftar]);
  const pemasukan = useMemo(() => daftar.filter((item) => item.jenis === 'masuk'), [daftar]);
  const totalMasuk = pemasukan.reduce((total, item) => total + item.jumlah, 0);
  const totalKeluar = pengeluaran.reduce((total, item) => total + item.jumlah, 0);

  const dataGrafik = useMemo(() => {
    const hasil = {};
    pengeluaran.forEach((item) => {
      const kategori = normalisasiKategori(item.kategori);
      hasil[kategori] = (hasil[kategori] ?? 0) + item.jumlah;
    });
    return Object.entries(hasil).sort((a, b) => b[1] - a[1]);
  }, [pengeluaran]);

  useEffect(() => {
    if (kategoriGrafikAktif && !dataGrafik.some(([kategori]) => kategori === kategoriGrafikAktif)) {
      setKategoriGrafikAktif(null);
    }
  }, [dataGrafik, kategoriGrafikAktif]);

  const totalPerKategori = useMemo(() => {
    const hasil = {};
    pengeluaran.forEach((item) => {
      const kategori = normalisasiKategori(item.kategori);
      hasil[kategori] = (hasil[kategori] ?? 0) + item.jumlah;
    });
    return hasil;
  }, [pengeluaran]);

  const transaksiTerfilter = useMemo(() => {
    const kata = pencarian.trim().toLocaleLowerCase('id-ID');
    return daftar.filter((item) => {
      const cocokJenis = filterJenis === 'semua' || item.jenis === filterJenis;
      const cocokKata = !kata || `${item.kategori} ${item.catatan ?? ''}`.toLocaleLowerCase('id-ID').includes(kata);
      return cocokJenis && cocokKata;
    });
  }, [daftar, filterJenis, pencarian]);

  const statusAnggaran = anggaran
    .map((item) => ({ ...item, terpakai: totalPerKategori[item.kategori] ?? 0, rasio: item.batas > 0 ? (totalPerKategori[item.kategori] ?? 0) / item.batas : 0 }))
    .filter((item) => item.rasio >= 0.8);

  function konfirmasiHapus(item) {
    Alert.alert('Hapus Transaksi', 'Yakin ingin menghapus data ini?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => hapus(item.id) },
    ]);
  }

  async function eksporCsv() {
    try {
      if (Platform.OS === 'web') {
        Alert.alert('Ekspor tidak tersedia', 'Berbagi file CSV tersedia melalui aplikasi Android atau iOS.');
        return;
      }
      const data = await ambilSemuaBulan();
      if (!data.length) {
        Alert.alert('Belum ada data', 'Tidak ada transaksi pada bulan ini untuk diekspor.');
        return;
      }
      const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
      const baris = [
        ['Tanggal', 'Tipe', 'Kategori', 'Keterangan', 'Nominal'],
        ...data.map((item) => [
          item.tanggal,
          item.jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran',
          item.kategori,
          item.catatan ?? '',
          item.jumlah,
        ]),
      ];
      const csv = `\uFEFF${baris.map((kolom) => kolom.map(escapeCsv).join(',')).join('\r\n')}`;
      const file = new File(Paths.cache, `laporan-keuangan-${bulan}.csv`);
      file.create({ overwrite: true, intermediates: true });
      await file.write(csv);
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Berbagi tidak tersedia', `File CSV tersimpan di cache aplikasi: ${file.uri}`);
        return;
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/csv',
        dialogTitle: `Laporan Keuangan ${labelBulan(bulan)}`,
        UTI: 'public.comma-separated-values-text',
      });
    } catch (error) {
      Alert.alert('Ekspor gagal', String(error));
    }
  }

  async function simpanBatasAnggaran() {
    const data = KATEGORI_KELUAR.map((kategori) => ({
      kategori,
      batas: Number((nilaiAnggaran[kategori] ?? '').replace(/\D/g, '')) || 0,
    }));
    try {
      await simpanAnggaran(data);
      setModalAnggaran(false);
      Alert.alert('Berhasil', 'Anggaran kategori berhasil diperbarui.');
    } catch (error) {
      Alert.alert('Gagal menyimpan', String(error));
    }
  }

  const filterBulan = (
    <View style={styles.monthPicker}>
      <TouchableOpacity onPress={bulanLalu} accessibilityLabel="Bulan sebelumnya" style={styles.monthArrow}>
        <Text style={styles.arrowText}>‹</Text>
      </TouchableOpacity>
      <Text style={styles.monthLabel}>{labelBulan(bulan)}</Text>
      <TouchableOpacity onPress={bulanDepan} accessibilityLabel="Bulan berikutnya" style={styles.monthArrow}>
        <Text style={styles.arrowText}>›</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <View>
            <Text style={styles.greeting}>Keuangan pribadi</Text>
            <Text style={styles.pageTitle}>Ringkasan</Text>
          </View>
          <TouchableOpacity style={styles.exportButton} onPress={eksporCsv}>
            <Text style={styles.exportIcon}>⇧</Text>
            <Text style={styles.exportText}>Ekspor CSV</Text>
          </TouchableOpacity>
        </View>

        {filterBulan}

        <View style={styles.balanceCard}>
          <Text style={styles.balanceCaption}>Total saldo</Text>
          <Text style={styles.balanceAmount}>{rupiah(saldoTotal)}</Text>
          <View style={styles.balanceDivider} />
          <View style={styles.summaryRow}>
            <View style={styles.summaryCell}>
              <View style={styles.summaryLabelRow}>
                <View style={[styles.summaryDot, { backgroundColor: '#34D399' }]} />
                <Text style={styles.summaryLabel}>Pemasukan bulan ini</Text>
              </View>
              <Text style={styles.summaryAmount}>{rupiah(totalMasuk)}</Text>
            </View>
            <View style={styles.summaryCell}>
              <View style={styles.summaryLabelRow}>
                <View style={[styles.summaryDot, { backgroundColor: '#FDA4AF' }]} />
                <Text style={styles.summaryLabel}>Pengeluaran bulan ini</Text>
              </View>
              <Text style={styles.summaryAmount}>{rupiah(totalKeluar)}</Text>
            </View>
          </View>
        </View>

        {statusAnggaran.length > 0 && (
          <View style={styles.alertList}>
            {statusAnggaran.map((item) => {
              const terlampaui = item.rasio >= 1;
              return (
                <View key={item.kategori} style={[styles.alertBanner, terlampaui && styles.alertDanger]}>
                  <Text style={styles.alertIcon}>{terlampaui ? '!' : '↗'}</Text>
                  <View style={styles.alertTextWrap}>
                    <Text style={[styles.alertTitle, terlampaui && styles.alertDangerText]}>
                      {terlampaui ? 'Anggaran terlampaui' : 'Mendekati batas anggaran'}
                    </Text>
                    <Text style={styles.alertDescription}>
                      {item.kategori} · {rupiah(item.terpakai)} dari {rupiah(item.batas)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Anggaran bulanan</Text>
            <Text style={styles.sectionSubtitle}>Pantau batas belanja per kategori</Text>
          </View>
          <TouchableOpacity style={styles.textButton} onPress={() => setModalAnggaran(true)}>
            <Text style={styles.textButtonLabel}>Atur</Text>
          </TouchableOpacity>
        </View>
        {anggaran.length === 0 ? (
          <TouchableOpacity style={styles.setupBudgetCard} onPress={() => setModalAnggaran(true)}>
            <Text style={styles.setupBudgetIcon}>＋</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.setupBudgetTitle}>Atur anggaran kategori</Text>
              <Text style={styles.setupBudgetSub}>Tentukan batas pengeluaran bulanan Anda</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.card}>
            {anggaran.map((item) => {
              const terpakai = totalPerKategori[item.kategori] ?? 0;
              const rasio = item.batas > 0 ? terpakai / item.batas : 0;
              const warna = rasio >= 1 ? '#DC2626' : rasio >= 0.8 ? WARNA.amber : WARNA.income;
              return (
                <View key={item.kategori} style={styles.budgetItem}>
                  <View style={styles.budgetTopLine}>
                    <View style={styles.budgetNameWrap}>
                      <Text style={styles.categoryIcon}>{IKON_KATEGORI[item.kategori] ?? '✨'}</Text>
                      <Text style={styles.budgetName}>{item.kategori}</Text>
                    </View>
                    <Text style={styles.budgetNumbers}>{rupiah(terpakai)} <Text style={styles.budgetSlash}>/ {rupiah(item.batas)}</Text></Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${Math.min(rasio * 100, 100)}%`, backgroundColor: warna }]} />
                  </View>
                  <Text style={[styles.progressCaption, { color: warna }]}>
                    {Math.round(rasio * 100)}% terpakai
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Pengeluaran</Text>
            <Text style={styles.sectionSubtitle}>Distribusi kategori bulan ini</Text>
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.chartRow}>
            <DonutChart
              data={dataGrafik}
              total={totalKeluar}
              selectedCategory={kategoriGrafikAktif}
              onSelect={setKategoriGrafikAktif}
            />
            <View style={styles.legendList}>
              {dataGrafik.length === 0 ? (
                <Text style={styles.emptyLegend}>Belum ada data kategori.</Text>
              ) : dataGrafik.map(([kategori, jumlah]) => (
                <TouchableOpacity
                  key={kategori}
                  style={[styles.legendItem, kategoriGrafikAktif === kategori && styles.legendItemActive]}
                  onPress={() => setKategoriGrafikAktif(kategoriGrafikAktif === kategori ? null : kategori)}
                >
                  <View style={[styles.legendDot, { backgroundColor: WARNA_KATEGORI[kategori] ?? '#64748B' }]} />
                  <View style={styles.legendTextWrap}>
                    <View style={styles.legendTopLine}>
                      <Text style={styles.legendName} numberOfLines={1}>{kategori}</Text>
                      <Text style={styles.legendPercent}>{Math.round((jumlah / totalKeluar) * 100)}%</Text>
                    </View>
                    <Text style={styles.legendAmount}>{rupiah(jumlah)}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={[styles.sectionHeader, styles.transactionHeading]}>
          <View>
            <Text style={styles.sectionTitle}>Riwayat transaksi</Text>
            <Text style={styles.sectionSubtitle}>{transaksiTerfilter.length} transaksi ditemukan</Text>
          </View>
        </View>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            value={pencarian}
            onChangeText={setPencarian}
            placeholder="Cari catatan atau kategori"
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
            returnKeyType="search"
          />
          {!!pencarian && <TouchableOpacity onPress={() => setPencarian('')}><Text style={styles.clearSearch}>×</Text></TouchableOpacity>}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeFilters}>
          {[
            ['semua', 'Semua'],
            ['masuk', 'Pemasukan'],
            ['keluar', 'Pengeluaran'],
          ].map(([jenis, label]) => (
            <TouchableOpacity
              key={jenis}
              style={[styles.typeChip, filterJenis === jenis && styles.typeChipActive]}
              onPress={() => setFilterJenis(jenis)}
            >
              <Text style={[styles.typeChipText, filterJenis === jenis && styles.typeChipTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {transaksiTerfilter.length === 0 ? (
          <View style={styles.emptyTransactions}>
            <Text style={styles.emptyIcon}>{daftar.length === 0 ? '🌱' : '⌕'}</Text>
            <Text style={styles.emptyTitle}>{daftar.length === 0 ? 'Belum ada transaksi' : 'Transaksi tidak ditemukan'}</Text>
            <Text style={styles.emptySubtitle}>{daftar.length === 0 ? 'Catat pemasukan atau pengeluaran pertama Anda.' : 'Coba kata kunci atau filter yang berbeda.'}</Text>
          </View>
        ) : transaksiTerfilter.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.transactionCard}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Tambah', { id: item.id })}
            onLongPress={() => konfirmasiHapus(item)}
          >
            <View style={[styles.transactionIconBox, item.jenis === 'masuk' ? styles.incomeIconBox : styles.expenseIconBox]}>
              <Text style={styles.transactionIcon}>{IKON_KATEGORI[item.kategori] ?? '✨'}</Text>
            </View>
            <View style={styles.transactionInfo}>
              <Text numberOfLines={1} style={styles.transactionTitle}>{item.catatan?.trim() || item.kategori}</Text>
              <Text style={styles.transactionMeta}>{item.kategori} · {item.tanggal}</Text>
            </View>
            <Text style={[styles.transactionAmount, item.jenis === 'masuk' ? styles.incomeAmount : styles.expenseAmount]}>
              {item.jenis === 'masuk' ? '+' : '−'}{rupiah(item.jumlah)}
            </Text>
          </TouchableOpacity>
        ))}
        <Text style={styles.longPressHint}>Tekan lama transaksi untuk menghapus</Text>
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('Tambah')} accessibilityLabel="Tambah transaksi">
        <Text style={styles.fabPlus}>＋</Text>
      </TouchableOpacity>

      <Modal visible={modalAnggaran} animationType="slide" transparent onRequestClose={() => setModalAnggaran(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Atur anggaran</Text>
                <Text style={styles.modalSubtitle}>{labelBulan(bulan)}</Text>
              </View>
              <TouchableOpacity onPress={() => setModalAnggaran(false)} style={styles.modalClose}>
                <Text style={styles.modalCloseText}>×</Text>
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {KATEGORI_KELUAR.map((kategori) => (
                <View style={styles.budgetEditRow} key={kategori}>
                  <View style={styles.budgetEditLabel}>
                    <Text style={styles.categoryIcon}>{IKON_KATEGORI[kategori] ?? '✨'}</Text>
                    <Text style={styles.budgetName}>{kategori}</Text>
                  </View>
                  <View style={styles.budgetInputWrap}>
                    <Text style={styles.rpPrefix}>Rp</Text>
                    <TextInput
                      style={styles.budgetInput}
                      keyboardType="numeric"
                      placeholder="Tanpa batas"
                      placeholderTextColor="#94A3B8"
                      value={nilaiAnggaran[kategori] ?? ''}
                      onChangeText={(text) => setNilaiAnggaran((prev) => ({ ...prev, [kategori]: text.replace(/\D/g, '') }))}
                    />
                  </View>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.saveBudgetButton} onPress={simpanBatasAnggaran}>
              <Text style={styles.saveBudgetText}>Simpan anggaran</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: WARNA.background },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 112 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  greeting: { fontSize: 13, color: WARNA.muted, fontWeight: '500' },
  pageTitle: { fontSize: 25, fontWeight: '800', color: WARNA.text, marginTop: 2, letterSpacing: -0.5 },
  exportButton: { backgroundColor: '#E5F0F1', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 5 },
  exportIcon: { fontSize: 18, fontWeight: '700', color: WARNA.primary },
  exportText: { color: WARNA.primary, fontWeight: '700', fontSize: 12 },
  monthPicker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginBottom: 16 },
  monthArrow: { height: 34, width: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  arrowText: { color: WARNA.primary, fontSize: 25, lineHeight: 28 },
  monthLabel: { minWidth: 140, textAlign: 'center', fontSize: 15, fontWeight: '700', color: WARNA.text },
  balanceCard: { backgroundColor: WARNA.primary, borderRadius: 22, padding: 21, marginBottom: 20, shadowColor: '#0F4C5C', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  balanceCaption: { fontSize: 13, color: '#C8DADD', fontWeight: '500' },
  balanceAmount: { fontSize: 31, color: '#FFFFFF', fontWeight: '800', marginTop: 5, letterSpacing: -0.5 },
  balanceDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.18)', marginVertical: 17 },
  summaryRow: { flexDirection: 'row', gap: 12 },
  summaryCell: { flex: 1 },
  summaryLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryDot: { width: 7, height: 7, borderRadius: 4 },
  summaryLabel: { color: '#C8DADD', fontSize: 10, flexShrink: 1 },
  summaryAmount: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', marginTop: 7 },
  alertList: { gap: 8, marginBottom: 18 },
  alertBanner: { backgroundColor: '#FFF7E6', borderRadius: 14, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#FDE7B2' },
  alertDanger: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  alertIcon: { color: '#B45309', fontSize: 16, fontWeight: '800', width: 23, height: 23, textAlign: 'center', textAlignVertical: 'center', backgroundColor: '#FDECC8', borderRadius: 12, overflow: 'hidden' },
  alertTextWrap: { flex: 1 },
  alertTitle: { color: '#92400E', fontSize: 12, fontWeight: '800' },
  alertDangerText: { color: '#B91C1C' },
  alertDescription: { color: '#7C6A4D', fontSize: 11, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, marginBottom: 11 },
  sectionTitle: { fontSize: 17, color: WARNA.text, fontWeight: '800' },
  sectionSubtitle: { fontSize: 11, color: WARNA.muted, marginTop: 3 },
  textButton: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, backgroundColor: '#E5F0F1' },
  textButtonLabel: { color: WARNA.primary, fontWeight: '800', fontSize: 12 },
  setupBudgetCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, marginBottom: 20, borderWidth: 1, borderColor: '#E9EEF2' },
  setupBudgetIcon: { fontSize: 19, color: WARNA.primary, backgroundColor: '#E5F0F1', width: 38, height: 38, textAlign: 'center', textAlignVertical: 'center', borderRadius: 12, overflow: 'hidden' },
  setupBudgetTitle: { color: WARNA.text, fontWeight: '700', fontSize: 13 },
  setupBudgetSub: { color: WARNA.muted, fontSize: 10, marginTop: 3 },
  chevron: { color: '#94A3B8', fontSize: 25 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, marginBottom: 20, borderWidth: 1, borderColor: '#EDF0F3' },
  budgetItem: { marginBottom: 14 },
  budgetTopLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  budgetNameWrap: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  categoryIcon: { fontSize: 15 },
  budgetName: { color: WARNA.text, fontSize: 12, fontWeight: '700' },
  budgetNumbers: { color: WARNA.text, fontSize: 11, fontWeight: '700' },
  budgetSlash: { color: WARNA.muted, fontWeight: '500' },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#EDF1F4', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  progressCaption: { fontSize: 10, fontWeight: '700', marginTop: 5, textAlign: 'right' },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  chartWrap: { width: 178, height: 178, alignItems: 'center', justifyContent: 'center' },
  chartCenter: { position: 'absolute', alignItems: 'center', width: 116 },
  chartCenterLabel: { fontSize: 10, color: WARNA.muted },
  chartCenterValue: { color: WARNA.text, fontSize: 12, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  chartEmpty: { width: 155, minHeight: 150, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  chartEmptyIcon: { fontSize: 38, color: '#CBD5E1' },
  chartEmptyText: { color: WARNA.muted, fontSize: 10, textAlign: 'center', marginTop: 5 },
  legendList: { flex: 1, gap: 13 },
  emptyLegend: { color: WARNA.muted, fontSize: 11, textAlign: 'center' },
  legendItem: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' },
  legendItemActive: { opacity: 0.72 },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  legendTextWrap: { flex: 1 },
  legendTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  legendName: { color: WARNA.text, fontWeight: '700', fontSize: 10, flex: 1 },
  legendPercent: { color: WARNA.muted, fontSize: 9, fontWeight: '700' },
  legendAmount: { color: WARNA.muted, fontSize: 9, marginTop: 2 },
  transactionHeading: { marginTop: 0 },
  searchBox: { minHeight: 44, backgroundColor: '#FFFFFF', borderRadius: 13, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E9EEF2', marginBottom: 10 },
  searchIcon: { fontSize: 21, color: '#94A3B8', marginRight: 8 },
  searchInput: { flex: 1, color: WARNA.text, fontSize: 13, paddingVertical: 8 },
  clearSearch: { color: WARNA.muted, fontSize: 21, paddingHorizontal: 4 },
  typeFilters: { gap: 8, paddingBottom: 13 },
  typeChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  typeChipActive: { backgroundColor: WARNA.primary, borderColor: WARNA.primary },
  typeChipText: { color: WARNA.muted, fontSize: 11, fontWeight: '700' },
  typeChipTextActive: { color: '#FFFFFF' },
  transactionCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 13, marginBottom: 9, borderWidth: 1, borderColor: '#EDF0F3' },
  transactionIconBox: { height: 42, width: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  incomeIconBox: { backgroundColor: '#D1FAE5' },
  expenseIconBox: { backgroundColor: '#FEE2E2' },
  transactionIcon: { fontSize: 20 },
  transactionInfo: { flex: 1, paddingRight: 5 },
  transactionTitle: { color: WARNA.text, fontSize: 13, fontWeight: '700' },
  transactionMeta: { color: WARNA.muted, fontSize: 10, marginTop: 5 },
  transactionAmount: { fontSize: 11, fontWeight: '800', textAlign: 'right', maxWidth: 116 },
  incomeAmount: { color: WARNA.income },
  expenseAmount: { color: WARNA.expense },
  longPressHint: { fontSize: 10, color: '#94A3B8', textAlign: 'center', marginTop: 4 },
  emptyTransactions: { alignItems: 'center', backgroundColor: '#FFFFFF', padding: 24, borderRadius: 16, borderWidth: 1, borderColor: '#EDF0F3' },
  emptyIcon: { fontSize: 29, marginBottom: 8 },
  emptyTitle: { fontWeight: '800', color: WARNA.text, fontSize: 14 },
  emptySubtitle: { color: WARNA.muted, fontSize: 11, textAlign: 'center', marginTop: 5, lineHeight: 17 },
  fab: { position: 'absolute', right: 22, bottom: 22, height: 58, width: 58, borderRadius: 20, backgroundColor: WARNA.primary, alignItems: 'center', justifyContent: 'center', elevation: 7, shadowColor: '#0F4C5C', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 5 } },
  fabPlus: { color: '#FFFFFF', fontSize: 31, lineHeight: 35, fontWeight: '400' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: WARNA.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%', paddingHorizontal: 20, paddingTop: 11, paddingBottom: 24 },
  modalHandle: { height: 4, width: 38, borderRadius: 2, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 17 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: WARNA.text },
  modalSubtitle: { color: WARNA.muted, fontSize: 12, marginTop: 4 },
  modalClose: { width: 34, height: 34, backgroundColor: '#E8EDF2', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modalCloseText: { color: WARNA.text, fontSize: 23, lineHeight: 26 },
  budgetEditRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#E8EDF2' },
  budgetEditLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  budgetInputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 10, width: 150 },
  rpPrefix: { fontSize: 11, color: WARNA.muted, fontWeight: '700' },
  budgetInput: { flex: 1, color: WARNA.text, fontSize: 13, paddingHorizontal: 5, paddingVertical: 9, textAlign: 'right' },
  saveBudgetButton: { backgroundColor: WARNA.primary, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 16 },
  saveBudgetText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});