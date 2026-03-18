// src/services/cache.service.ts

import AsyncStorage from '@react-native-async-storage/async-storage';

// TTL padrão: 30 segundos — cache apenas como buffer,
// não como fonte principal de dados
const TTL_PADRAO = 30 * 1000;

// TTL para dados que mudam raramente
const TTL_LONGO = 10 * 60 * 1000; // 10 minutos

export const cacheService = {
  async salvar<T>(chave: string, dados: T): Promise<void> {
    try {
      const payload = JSON.stringify({ dados, timestamp: Date.now() });
      await AsyncStorage.setItem(chave, payload);
    } catch {
      // Falha silenciosa
    }
  },

  async carregar<T>(chave: string, maxIdadeMs = TTL_PADRAO): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(chave);
      if (!raw) return null;
      const { dados, timestamp } = JSON.parse(raw);
      const idade = Date.now() - timestamp;
      if (idade > maxIdadeMs) return null;
      return dados as T;
    } catch {
      return null;
    }
  },

  // Carrega sem verificar validade — útil para modo offline
  async carregarSemTTL<T>(chave: string): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(chave);
      if (!raw) return null;
      const { dados } = JSON.parse(raw);
      return dados as T;
    } catch {
      return null;
    }
  },

  async limpar(chave: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(chave);
    } catch { }
  },

  // Invalida todas as chaves com determinado prefixo
  async invalidarPrefixo(prefixo: string): Promise<void> {
    try {
      const todasChaves = await AsyncStorage.getAllKeys();
      const chavesFiltradas = todasChaves.filter(k => k.startsWith(prefixo));
      if (chavesFiltradas.length > 0) {
        await AsyncStorage.multiRemove(chavesFiltradas);
      }
    } catch { }
  },

  // Orçamento — TTL longo pois muda raramente
  async salvarOrcamento(grupoId: string, valor: number): Promise<void> {
    await this.salvar(`orcamento_${grupoId}`, valor);
  },

  async carregarOrcamento(grupoId: string): Promise<number | null> {
    return this.carregar<number>(`orcamento_${grupoId}`, Infinity);
  },
};
