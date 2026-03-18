// src/services/metas.service.ts

import { supabase } from '../supabase/client';
import { Meta, MetaInsert } from '../types';

export const metasService = {

  async buscarPorMes(grupoId: string, mes: number, ano: number): Promise<Meta[]> {
    const { data, error } = await supabase
      .from('metas')
      .select('*')
      .eq('grupo_id', grupoId)
      .eq('mes', mes)
      .eq('ano', ano);
    if (error) throw new Error(error.message);
    return (data as Meta[]) ?? [];
  },

  async salvar(meta: MetaInsert): Promise<Meta> {
    const { data, error } = await supabase
      .from('metas')
      .upsert(meta, { onConflict: 'grupo_id,categoria,mes,ano' })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Meta;
  },

  async deletar(id: string): Promise<void> {
    const { error } = await supabase.from('metas').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },
};
