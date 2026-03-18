// src/hooks/useTransacoes.ts

import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Transacao, FiltroTransacao, DashboardResumo } from '../types';
import { transacoesService } from '../services/transacoes.service';
import { cacheService } from '../services/cache.service';
import { supabase } from '../supabase/client';
import { CACHE_KEYS } from '../constants';

// TTL curto: 30 segundos — cache só como buffer de performance,
// não como fonte de verdade
const CACHE_TTL = 30 * 1000;

export function useTransacoes(filtro: FiltroTransacao) {
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const ultimaBuscaRef = useRef<number>(0);

  const cacheKey = CACHE_KEYS.TRANSACOES(filtro.grupoId, filtro.mes, filtro.ano);

  const carregar = useCallback(async (usarCache = true) => {
    if (!filtro.grupoId) {
      setCarregando(false);
      return;
    }

    setErro(null);

    // Mostra cache imediatamente enquanto busca dados frescos
    // (stale-while-revalidate)
    if (usarCache) {
      const cached = await cacheService.carregar<Transacao[]>(cacheKey, CACHE_TTL);
      if (cached && cached.length > 0) {
        setTransacoes(cached);
        setCarregando(false);
        // Mesmo com cache válido, ainda busca do banco em background
        // para garantir dados frescos
      }
    }

    try {
      const dados = await transacoesService.buscarPorMes(filtro);
      setTransacoes(dados);
      await cacheService.salvar(cacheKey, dados);
      ultimaBuscaRef.current = Date.now();
    } catch (e: any) {
      // Se falhar e tiver cache (mesmo expirado), usa o cache
      const cached = await cacheService.carregarSemTTL<Transacao[]>(cacheKey);
      if (cached) setTransacoes(cached);
      setErro(e.message ?? 'Erro ao carregar transações');
    } finally {
      setCarregando(false);
    }
  }, [filtro.grupoId, filtro.mes, filtro.ano, filtro.tipo]);

  // ── Realtime (melhor esforço — pode não funcionar em todas as redes) ──
  useEffect(() => {
    if (!filtro.grupoId) return;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channel = supabase
      .channel(`transacoes:grupo:${filtro.grupoId}:${filtro.mes}:${filtro.ano}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transacoes',
          filter: `grupo_id=eq.${filtro.grupoId}`,
        },
        () => {
          // Invalida cache e recarrega imediatamente
          cacheService.limpar(cacheKey);
          carregar(false);
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [filtro.grupoId, filtro.mes, filtro.ano]);

  // ── AppState: recarrega quando app volta ao foco ──────────────────
  // Resolve o problema do APK que não atualiza sem fechar
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      const anterior = appStateRef.current;
      appStateRef.current = nextState;

      // App voltou ao foco (background/inactive → active)
      if (
        (anterior === 'background' || anterior === 'inactive') &&
        nextState === 'active' &&
        filtro.grupoId
      ) {
        const agora = Date.now();
        const tempoDesdeUltimaBusca = agora - ultimaBuscaRef.current;

        // Só recarrega se passou mais de 10 segundos desde a última busca
        // evita reload desnecessário ao voltar rapidamente
        if (tempoDesdeUltimaBusca > 10 * 1000) {
          cacheService.limpar(cacheKey);
          carregar(false);
        }
      }
    });

    return () => subscription.remove();
  }, [filtro.grupoId, filtro.mes, filtro.ano, carregar]);

  // ── Carga inicial ─────────────────────────────────────────────────
  useEffect(() => {
    carregar(true);
  }, [carregar]);

  const resumo = calcularResumo(transacoes, 0);

  return {
    transacoes,
    carregando,
    erro,
    recarregar: () => {
      cacheService.limpar(cacheKey);
      return carregar(false);
    },
    resumo,
  };
}

export function calcularResumo(transacoes: Transacao[], orcamento: number): DashboardResumo {
  const totalDespesas = transacoes
    .filter(t => t.tipo === 'despesa')
    .reduce((acc, t) => acc + t.valor, 0);

  const totalRendas = transacoes
    .filter(t => t.tipo === 'renda')
    .reduce((acc, t) => acc + t.valor, 0);

  const saldo = totalRendas - totalDespesas;
  const base = orcamento > 0 ? orcamento : totalRendas > 0 ? totalRendas : 1;
  const percentualGasto = Math.min((totalDespesas / base) * 100, 100);

  return {
    totalDespesas,
    totalRendas,
    saldo,
    orcamentoMensal: orcamento,
    percentualGasto,
    transacoesRecentes: transacoes.slice(0, 10),
  };
}
