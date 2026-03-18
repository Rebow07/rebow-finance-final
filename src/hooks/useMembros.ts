// src/hooks/useMembros.ts

import { useState, useEffect, useCallback } from 'react';
import { Membro } from '../types';
import { supabase } from '../supabase/client';

export function useMembros(grupoId: string) {
  const [membros, setMembros] = useState<Membro[]>([]);
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(async () => {
    if (!grupoId) return;
    setCarregando(true);
    try {
      const { data, error } = await supabase.rpc('buscar_membros_grupo', {
        p_grupo_id: grupoId,
      });
      if (error) throw error;
      setMembros((data as Membro[]) ?? []);
    } catch (e) {
      console.error('Erro ao buscar membros:', e);
    } finally {
      setCarregando(false);
    }
  }, [grupoId]);

  useEffect(() => { carregar(); }, [carregar]);

  // Retorna o nome de um usuário pelo ID
  function getNome(userId: string): string | null {
    return membros.find(m => m.user_id === userId)?.nome ?? null;
  }

  return { membros, carregando, recarregar: carregar, getNome };
}
