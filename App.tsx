import 'react-native-url-polyfill/auto';
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Image } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import AppNavigator from './src/navigation';
import { AppProvider } from './src/context/AppContext';
import { ThemeProvider } from './src/context/ThemeContext';

SplashScreen.preventAutoHideAsync();

export default function App() {
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    setTimeout(async () => {
      await SplashScreen.hideAsync();
      setPronto(true);
    }, 1500);
  }, []);

  if (!pronto) {
    return (
      <View style={s.splash}>
        <Image
          source={require('./assets/logo_rebow.png')}
          style={s.logo}
          resizeMode="contain"
        />
        <ActivityIndicator color="#c9a227" style={{ marginTop: 32 }} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppProvider>
            <AppNavigator />
          </AppProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  splash: {
    flex: 1, backgroundColor: '#0f0f0d',
    alignItems: 'center', justifyContent: 'center',
  },
  logo: { width: 160, height: 160 },
});
