// src/hooks/useRendas.ts

import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { Renda } from '../types';
import { rendasService } from '../services/rendas.service';

export function useRendas(grupoId: string) {
  const [rendas, setRendas] = useState<Renda[]>([]);
  const [carregando, setCarregando] = useState(true);

  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const ultimaBuscaRef = useRef<number>(0);

  const carregar = useCallback(async () => {
    if (!grupoId) { setCarregando(false); return; }
    setCarregando(true);
    try {
      const dados = await rendasService.buscarPorGrupo(grupoId);
      setRendas(dados);
      ultimaBuscaRef.current = Date.now();
    } catch {
      // erro silencioso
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

  const totalRendas = rendasService.calcularTotal(rendas);

  return { rendas, carregando, recarregar: carregar, totalRendas };
}
