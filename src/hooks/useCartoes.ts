// src/hooks/useCartoes.ts

import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Cartao, CartaoResumo, Transacao } from '../types';
import { cartoesService } from '../services/cartoes.service';
import { supabase } from '../supabase/client';

async function buscarTodasTransacoesCartao(grupoId: string): Promise<Transacao[]> {
  const hoje = new Date();
  const dataHoje = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;

  const { data, error } = await supabase
    .from('transacoes')
    .select('*')
    .eq('grupo_id', grupoId)
    .eq('tipo', 'despesa')
    .not('cartao_id', 'is', null)
    .gte('data', dataHoje);

  if (error) console.error('Erro ao buscar transações cartão:', error.message);
  return (data as Transacao[]) ?? [];
}

export function useCartoes(grupoId: string) {
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [transacoesCartao, setTransacoesCartao] = useState<Transacao[]>([]);
  const [carregando, setCarregando] = useState(true);

  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const ultimaBuscaRef = useRef<number>(0);

  const carregar = useCallback(async () => {
    if (!grupoId) { setCarregando(false); return; }
    setCarregando(true);
    try {
      const [c, t] = await Promise.all([
        cartoesService.buscarPorGrupo(grupoId),
        buscarTodasTransacoesCartao(grupoId),
      ]);
      setCartoes(c);
      setTransacoesCartao(t);
      ultimaBuscaRef.current = Date.now();
    } catch (e) {
      console.error('Erro useCartoes:', e);
    } finally {
      setCarregando(false);
    }
  }, [grupoId]);

  useEffect(() => { carregar(); }, [carregar]);

  // Recarrega quando app volta ao foco
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      const anterior = appStateRef.current;
      appStateRef.current = nextState;

      if (
        (anterior === 'background' || anterior === 'inactive') &&
        nextState === 'active' &&
        grupoId
      ) {
        const tempoDesdeUltimaBusca = Date.now() - ultimaBuscaRef.current;
        if (tempoDesdeUltimaBusca > 10 * 1000) {
          carregar();
        }
      }
    });

    return () => subscription.remove();
  }, [grupoId, carregar]);

  function obterResumos(): CartaoResumo[] {
    return cartoesService.calcularResumos(cartoes, transacoesCartao);
  }

  function obterResumosCom(_t: Transacao[], _m: number, _a: number): CartaoResumo[] {
    return cartoesService.calcularResumos(cartoes, transacoesCartao);
  }

  return { cartoes, carregando, recarregar: carregar, obterResumos, obterResumosCom };
}
