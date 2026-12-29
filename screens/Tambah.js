import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useTransaksi } from '../context/TransaksiContext';
import { KATEGORI_KELUAR, KATEGORI_MASUK, hariIni, rupiah } from '../utils';

const WARNA = {
  primary: '#0F4C5C',
  text: '#1E293B',
  muted: '#64748B',
  income: '#10B981',
  expense: '#EF4444',
};

export default function Tambah({ navigation, route }) {
  const db = useSQLiteContext();
  const { tambah, ubah, hapus } = useTransaksi();
  const id = route.params?.id;
  const sedangEdit = id !== undefined && id !== null;
  const [jenis, setJenis] = useState('keluar');
  const [jumlah, setJumlah] = useState('');
  const [kategori, setKategori] = useState(KATEGORI_KELUAR[0]);
  const [catatan, setCatatan] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [memuat, setMemuat] = useState(sedangEdit);
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    let aktif = true;
    async function muatTransaksi() {
      if (!sedangEdit) return;
      try {
        const transaksi = await db.getFirstAsync('SELECT * FROM transaksi WHERE id = ?', [id]);
        if (!aktif) return;
        if (!transaksi) {
          Alert.alert('Data tidak ditemukan', 'Transaksi ini mungkin sudah dihapus.');
          navigation.goBack();
          return;
        }
        setJenis(transaksi.jenis);
        setJumlah(String(transaksi.jumlah));
        setKategori(transaksi.kategori);
        setCatatan(transaksi.catatan ?? '');
        setTanggal(transaksi.tanggal);
      } catch (error) {
        Alert.alert('Gagal memuat transaksi', String(error));
      } finally {
        if (aktif) setMemuat(false);
      }
    }
    muatTransaksi();
    return () => { aktif = false; };
  }, [db, id, sedangEdit, navigation]);

  const daftarKategori = jenis === 'keluar' ? KATEGORI_KELUAR : KATEGORI_MASUK;
  const pilihanKategori = useMemo(
    () => (kategori && !daftarKategori.includes(kategori) ? [kategori, ...daftarKategori] : daftarKategori),
    [daftarKategori, kategori]
  );

  function pilihJenis(nilai) {
    setJenis(nilai);
    if (! (nilai === 'keluar' ? KATEGORI_KELUAR : KATEGORI_MASUK).includes(kategori)) {
      setKategori((nilai === 'keluar' ? KATEGORI_KELUAR : KATEGORI_MASUK)[0]);
    }
  }

  function konfirmasiHapus() {
    Alert.alert('Hapus Transaksi', 'Yakin ingin menghapus data ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await hapus(id);
            navigation.goBack();
          } catch (error) {
            Alert.alert('Gagal menghapus', String(error));
          }
        },
      },
    ]);
  }

  async function simpan() {
    const angka = parseInt(jumlah.replace(/\D/g, ''), 10);
    if (Number.isNaN(angka) || angka <= 0) {
      Alert.alert('Jumlah tidak valid', 'Masukkan jumlah lebih dari 0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      Alert.alert('Tanggal tidak valid', 'Gunakan format YYYY-MM-DD, contoh 2026-11-30.');
      return;
    }
    const [tahun, bulan, hari] = tanggal.split('-').map(Number);
    const hariMaksimal = new Date(tahun, bulan, 0).getDate();
    if (bulan < 1 || bulan > 12 || hari < 1 || hari > hariMaksimal) {
      Alert.alert('Tanggal tidak valid', 'Tanggal tersebut tidak ada pada kalender.');
      return;
    }

    setMenyimpan(true);
    try {
      const data = { jenis, jumlah: angka, kategori, catatan: catatan.trim(), tanggal };
      if (sedangEdit) await ubah(id, data);
      else await tambah(data);
      navigation.goBack();
    } catch (error) {
      Alert.alert('Gagal menyimpan', String(error));
    } finally {
      setMenyimpan(false);
    }
  }

  if (memuat) {
    return <View style={styles.loading}><Text style={styles.helperText}>Memuat transaksi…</Text></View>;
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.introTitle}>{sedangEdit ? 'Perbarui catatan' : 'Catat transaksi baru'}</Text>
        <Text style={styles.introSubtitle}>Lengkapi detail transaksi keuangan Anda.</Text>

        <View style={styles.typeSelector}>
          {[
            ['keluar', 'Pengeluaran'],
            ['masuk', 'Pemasukan'],
          ].map(([nilai, label]) => (
            <TouchableOpacity
              key={nilai}
              style={[styles.typeOption, jenis === nilai && (nilai === 'masuk' ? styles.incomeActive : styles.expenseActive)]}
              onPress={() => pilihJenis(nilai)}
            >
              <Text style={[styles.typeText, jenis === nilai && styles.typeTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.amountCard}>
          <Text style={styles.fieldLabel}>Jumlah transaksi</Text>
          <View style={styles.amountInputRow}>
            <Text style={styles.currency}>Rp</Text>
            <TextInput
              style={styles.amountInput}
              value={jumlah}
              onChangeText={(text) => setJumlah(text.replace(/\D/g, ''))}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor="#CBD5E1"
              autoFocus={!sedangEdit}
            />
          </View>
          {!!jumlah && <Text style={styles.amountPreview}>{rupiah(parseInt(jumlah, 10) || 0)}</Text>}
        </View>

        <Text style={styles.fieldLabel}>Kategori</Text>
        <View style={styles.categoryGrid}>
          {pilihanKategori.map((nama) => (
            <TouchableOpacity
              key={nama}
              style={[styles.categoryChip, kategori === nama && styles.categoryChipActive]}
              onPress={() => setKategori(nama)}
            >
              <Text style={[styles.categoryChipText, kategori === nama && styles.categoryChipTextActive]}>{nama}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.fieldLabel}>Catatan <Text style={styles.optional}>(opsional)</Text></Text>
        <TextInput
          style={styles.input}
          value={catatan}
          onChangeText={setCatatan}
          placeholder="Contoh: makan siang bersama"
          placeholderTextColor="#94A3B8"
          maxLength={120}
        />

        <Text style={styles.fieldLabel}>Tanggal</Text>
        <View style={styles.dateField}>
          <Text style={styles.dateIcon}>▦</Text>
          <TextInput
            style={styles.dateInput}
            value={tanggal}
            onChangeText={setTanggal}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#94A3B8"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
          <TouchableOpacity onPress={() => setTanggal(hariIni())} style={styles.todayButton}>
            <Text style={styles.todayButtonText}>Hari ini</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.dateHint}>Gunakan format tahun-bulan-tanggal, contoh 2026-11-30.</Text>

        <TouchableOpacity style={[styles.saveButton, menyimpan && styles.disabledButton]} onPress={simpan} disabled={menyimpan}>
          <Text style={styles.saveButtonText}>{menyimpan ? 'Menyimpan…' : sedangEdit ? 'Simpan perubahan' : 'Simpan transaksi'}</Text>
        </TouchableOpacity>

        {sedangEdit && (
          <TouchableOpacity style={styles.deleteButton} onPress={konfirmasiHapus}>
            <Text style={styles.deleteButtonText}>Hapus transaksi</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F9' },
  content: { padding: 20, paddingBottom: 36 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F6F9' },
  helperText: { color: WARNA.muted, fontSize: 13 },
  introTitle: { color: WARNA.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  introSubtitle: { color: WARNA.muted, fontSize: 12, marginTop: 5, marginBottom: 20 },
  typeSelector: { flexDirection: 'row', backgroundColor: '#E8EDF2', borderRadius: 14, padding: 4, marginBottom: 22 },
  typeOption: { flex: 1, paddingVertical: 11, alignItems: 'center', borderRadius: 11 },
  expenseActive: { backgroundColor: WARNA.expense },
  incomeActive: { backgroundColor: WARNA.income },
  typeText: { fontSize: 13, color: WARNA.muted, fontWeight: '700' },
  typeTextActive: { color: '#FFFFFF' },
  amountCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 17, marginBottom: 22, borderWidth: 1, borderColor: '#E8EDF2' },
  fieldLabel: { fontSize: 12, color: WARNA.text, fontWeight: '700', marginBottom: 9, marginTop: 5 },
  amountInputRow: { flexDirection: 'row', alignItems: 'center' },
  currency: { color: WARNA.muted, fontSize: 19, fontWeight: '700', marginRight: 9 },
  amountInput: { flex: 1, color: WARNA.text, fontSize: 34, fontWeight: '800', paddingVertical: 3 },
  amountPreview: { color: WARNA.muted, fontSize: 11, marginTop: 7 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  categoryChip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  categoryChipActive: { backgroundColor: '#E5F0F1', borderColor: WARNA.primary },
  categoryChipText: { color: WARNA.muted, fontSize: 12, fontWeight: '700' },
  categoryChipTextActive: { color: WARNA.primary },
  optional: { color: '#94A3B8', fontWeight: '500' },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 13, paddingHorizontal: 14, paddingVertical: 13, fontSize: 13, color: WARNA.text, marginBottom: 18 },
  dateField: { minHeight: 48, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 13, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center' },
  dateIcon: { color: WARNA.primary, fontSize: 17, marginRight: 9 },
  dateInput: { flex: 1, color: WARNA.text, fontSize: 13, paddingVertical: 10 },
  todayButton: { backgroundColor: '#E5F0F1', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9 },
  todayButtonText: { color: WARNA.primary, fontSize: 10, fontWeight: '800' },
  dateHint: { fontSize: 10, color: WARNA.muted, marginTop: 7, marginBottom: 22 },
  saveButton: { backgroundColor: WARNA.primary, borderRadius: 14, paddingVertical: 15, alignItems: 'center', elevation: 2 },
  disabledButton: { opacity: 0.6 },
  saveButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  deleteButton: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  deleteButtonText: { color: WARNA.expense, fontSize: 13, fontWeight: '800' },
});