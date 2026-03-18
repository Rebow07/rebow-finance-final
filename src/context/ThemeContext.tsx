// src/context/ThemeContext.tsx
// Gerencia tema claro/escuro com persistência no AsyncStorage

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@rebow_tema';

interface ThemeContextData {
  isDark: boolean;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextData>({
  isDark: true,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(true); // escuro por padrão

  // Carrega preferência salva
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(valor => {
      if (valor !== null) setIsDark(valor === 'dark');
    });
  }, []);

  function toggleTheme() {
    const novoTema = !isDark;
    setIsDark(novoTema);
    AsyncStorage.setItem(STORAGE_KEY, novoTema ? 'dark' : 'light');
  }

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  return useContext(ThemeContext);
}
