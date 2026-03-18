// src/services/reservas.service.ts

import { supabase } from '../supabase/client';
import { Reserva, ReservaInsert, ReservaMovimento } from '../types';

export const reservasService = {

  async buscarPorGrupo(grupoId: string): Promise<Reserva[]> {
    const { data, error } = await supabase
      .from('reservas')
      .select('*')
      .eq('grupo_id', grupoId)
      .eq('ativo', true)
      .order('criado_em', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as Reserva[]) ?? [];
  },

  async inserir(reserva: ReservaInsert): Promise<Reserva> {
    const { data, error } = await supabase
      .from('reservas')
      .insert(reserva)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Reserva;
  },

  async atualizar(id: string, campos: Partial<ReservaInsert>): Promise<Reserva> {
    const { data, error } = await supabase
      .from('reservas')
      .update(campos)
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Reserva;
  },

  async deletar(id: string): Promise<void> {
    await supabase.from('reservas').update({ ativo: false }).eq('id', id);
  },

  async mover(
    reservaId: string,
    grupoId: string,
    criadoPor: string,
    tipo: 'deposito' | 'saque',
    valor: number,
    descricao?: string,
  ): Promise<void> {
    // Busca valor atual
    const { data: res } = await supabase
      .from('reservas')
      .select('valor_atual')
      .eq('id', reservaId)
      .single();

    const atual = (res as any)?.valor_atual ?? 0;
    const novoValor = tipo === 'deposito' ? atual + valor : Math.max(0, atual - valor);

    // Atualiza saldo
    const { error: errUp } = await supabase
      .from('reservas')
      .update({ valor_atual: novoValor })
      .eq('id', reservaId);
    if (errUp) throw new Error(errUp.message);

    // Registra movimento
    const { error: errMov } = await supabase
      .from('reservas_movimentos')
      .insert({ reserva_id: reservaId, grupo_id: grupoId, criado_por: criadoPor, tipo, valor, descricao });
    if (errMov) throw new Error(errMov.message);
  },

  async buscarMovimentos(reservaId: string): Promise<ReservaMovimento[]> {
    const { data, error } = await supabase
      .from('reservas_movimentos')
      .select('*')
      .eq('reserva_id', reservaId)
      .order('criado_em', { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    return (data as ReservaMovimento[]) ?? [];
  },
};
