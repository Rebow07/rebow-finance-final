// src/hooks/useRecorrentes.ts

import { useState, useEffect, useCallback } from 'react';
import { Recorrente } from '../types';
import { recorrentesService } from '../services/recorrentes.service';

export function useRecorrentes(grupoId: string) {
  const [recorrentes, setRecorrentes] = useState<Recorrente[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [ultimaGeracao, setUltimaGeracao] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    if (!grupoId) { setCarregando(false); return; }
    setCarregando(true);
    try {
      const dados = await recorrentesService.buscarPorGrupo(grupoId);
      setRecorrentes(dados);
    } catch (e) {
      console.error('Erro useRecorrentes:', e);
    } finally {
      setCarregando(false);
    }
  }, [grupoId]);

  useEffect(() => { carregar(); }, [carregar]);

  // ── Gera pendentes automaticamente ao carregar ────────────────────
  // Funciona como fallback da Edge Function
  useEffect(() => {
    if (!grupoId || recorrentes.length === 0) return;
    gerarPendentes();
  }, [grupoId, recorrentes.length]);

  async function gerarPendentes(): Promise<number> {
    if (!grupoId) return 0;
    setGerando(true);
    try {
      const geradas = await recorrentesService.gerarPendentes(grupoId);
      setUltimaGeracao(Date.now());
      return geradas;
    } catch (e) {
      console.error('Erro ao gerar pendentes:', e);
      return 0;
    } finally {
      setGerando(false);
    }
  }

  const ativas = recorrentes.filter(r => r.ativo);
  const totalMensal = ativas.reduce((acc, r) => acc + r.valor, 0);

  // Próximas a vencer nos próximos 7 dias
  const hoje = new Date().getDate();
  const proximasVencer = ativas.filter(r => {
    const diff = r.dia_vencimento - hoje;
    return diff >= 0 && diff <= 7;
  });

  return {
    recorrentes,
    ativas,
    totalMensal,
    proximasVencer,
    carregando,
    gerando,
    ultimaGeracao,
    recarregar: carregar,
    gerarPendentes,
  };
}
