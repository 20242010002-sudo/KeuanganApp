import { Suspense } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SQLiteProvider } from 'expo-sqlite';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { initDb } from './db';
import { TransaksiProvider } from './context/TransaksiContext';
import Beranda from './screens/Beranda';
import Tambah from './screens/Tambah';

const Stack = createNativeStackNavigator();

// Tampilan sementara selagi database disiapkan
function Memuat() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" color="#1B2A41" />
    </View>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Memuat />}>
      {/* Semua komponen di dalam sini bisa mengakses database */}
      <SQLiteProvider databaseName="keuangan.db" onInit={initDb} useSuspense>
        {/* Semua komponen di dalam sini bisa mengakses data transaksi (Context) */}
        <TransaksiProvider>
          <NavigationContainer>
            <StatusBar style="dark" />
            <Stack.Navigator
              screenOptions={{
                headerStyle: { backgroundColor: '#F4F6F9' },
                headerTintColor: '#0F4C5C',
                headerTitleStyle: { color: '#1E293B', fontWeight: '700' },
                headerShadowVisible: false,
                contentStyle: { backgroundColor: '#F4F6F9' },
              }}
            >
              <Stack.Screen name="Beranda" component={Beranda} options={{ title: 'Keuangan' }} />
              <Stack.Screen
                name="Tambah"
                component={Tambah}
                options={({ route }) => ({ title: route.params?.id ? 'Edit Transaksi' : 'Tambah Transaksi' })}
              />
            </Stack.Navigator>
          </NavigationContainer>
        </TransaksiProvider>
      </SQLiteProvider>
    </Suspense>
  );
}
