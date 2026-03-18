// src/services/recorrentes.service.ts

import { supabase } from '../supabase/client';
import { Recorrente, RecorrenteInsert } from '../types';

export const recorrentesService = {

  async buscarPorGrupo(grupoId: string): Promise<Recorrente[]> {
    const { data, error } = await supabase
      .from('recorrentes')
      .select('*')
      .eq('grupo_id', grupoId)
      .order('dia_vencimento', { ascending: true });
    if (error) throw new Error(`Erro ao buscar recorrentes: ${error.message}`);
    return (data as Recorrente[]) ?? [];
  },

  async inserir(recorrente: RecorrenteInsert): Promise<Recorrente> {
    const { data, error } = await supabase
      .from('recorrentes')
      .insert(recorrente)
      .select()
      .single();
    if (error) throw new Error(`Erro ao inserir recorrente: ${error.message}`);
    return data as Recorrente;
  },

  async atualizar(id: string, campos: Partial<RecorrenteInsert>): Promise<Recorrente> {
    const { data, error } = await supabase
      .from('recorrentes')
      .update(campos)
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(`Erro ao atualizar recorrente: ${error.message}`);
    return data as Recorrente;
  },

  async desativar(id: string): Promise<void> {
    const { error } = await supabase
      .from('recorrentes')
      .update({ ativo: false })
      .eq('id', id);
    if (error) throw new Error(`Erro ao desativar recorrente: ${error.message}`);
  },

  async deletar(id: string): Promise<void> {
    const { error } = await supabase
      .from('recorrentes')
      .delete()
      .eq('id', id);
    if (error) throw new Error(`Erro ao deletar recorrente: ${error.message}`);
  },

  // ── Gera as transações pendentes via RPC ──────────────────────────
  // Chamado pelo app como fallback (Edge Function é o principal)
  async gerarPendentes(grupoId: string): Promise<number> {
    const { data, error } = await supabase.rpc('gerar_recorrentes', {
      p_grupo_id: grupoId,
    });
    if (error) throw new Error(`Erro ao gerar recorrentes: ${error.message}`);
    return (data as number) ?? 0;
  },
};
