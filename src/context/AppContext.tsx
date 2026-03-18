import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { Grupo, FiltroTempo, Membro } from '../types';
import { supabase } from '../supabase/client';
import { ORCAMENTO_PADRAO } from '../constants';
import { cacheService } from '../services/cache.service';

interface AppContextData {
  // Auth
  sessao: Session | null;
  usuario: User | null;
  carregandoAuth: boolean;
  sair: () => Promise<void>;

  // Perfil ✅ NOVO
  nomeUsuario: string;
  setNomeUsuario: (nome: string) => Promise<void>;

  // Grupo
  grupo: Grupo | null;
  grupoId: string;
  carregandoGrupo: boolean;

  // Membros ✅ NOVO
  membros: Membro[];
  getNomeMembro: (userId: string) => string;

  // Período
  mesSelecionado: number;
  setMesSelecionado: (mes: number) => void;
  anoSelecionado: number;
  setAnoSelecionado: (ano: number) => void;

  // Orçamento
  orcamentoMensal: number;
  setOrcamentoMensal: (valor: number) => void;

  // Filtro dashboard
  filtroTempo: FiltroTempo;
  setFiltroTempo: (filtro: FiltroTempo) => void;
}

const AppContext = createContext<AppContextData>({} as AppContextData);

export function AppProvider({ children }: { children: ReactNode }) {
  const hoje = new Date();

  // Auth States
  const [sessao, setSessao] = useState<Session | null>(null);
  const [carregandoAuth, setCarregandoAuth] = useState(true);

  // Perfil ✅ NOVO
  const [nomeUsuario, setNomeUsuarioState] = useState('');

  // Grupo States
  const [grupo, setGrupo] = useState<Grupo | null>(null);
  const [grupoId, setGrupoId] = useState('');
  const [carregandoGrupo, setCarregandoGrupo] = useState(false);

  // Membros ✅ NOVO
  const [membros, setMembros] = useState<Membro[]>([]);

  // Período States
  const [mesSelecionado, setMesSelecionado] = useState(hoje.getMonth() + 1);
  const [anoSelecionado, setAnoSelecionado] = useState(hoje.getFullYear());

  // Orçamento State
  const [orcamentoMensal, setOrcamentoMensalState] = useState(ORCAMENTO_PADRAO);

  // Filtro Dashboard
  const [filtroTempo, setFiltroTempo] = useState<FiltroTempo>('mensal');

  // ── 1. Gestão de Autenticação ──────────────────
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSessao(session);
      setCarregandoAuth(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessao(session);
      setCarregandoAuth(false);

      if (!session) {
        setGrupo(null);
        setGrupoId('');
        setNomeUsuarioState('');  // ✅ limpa nome ao sair
        setMembros([]);           // ✅ limpa membros ao sair
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // ── 2. Fluxo de Dados: Usuário -> Grupo ────────
  useEffect(() => {
    if (sessao?.user) {
      carregarGrupoDoUsuario(sessao.user.id);
    }
  }, [sessao?.user?.id]);

  // ── 3. Fluxo de Dados: Grupo -> Orçamento + Membros ──
  useEffect(() => {
    if (grupoId) {
      carregarOrcamento();
      carregarMembros(); // ✅ NOVO
    }
  }, [grupoId]);

  // Função principal de carregamento
  async function carregarGrupoDoUsuario(userId: string) {
    setCarregandoGrupo(true);
    try {
      const { data, error } = await supabase
        .from('membros')
        // ✅ mantém codigo_convite + adiciona nome do membro
        .select('grupo_id, nome, grupos(id, nome, email_relatorio, criado_em, codigo_convite)')
        .eq('user_id', userId)
        .single();

      if (error || !data) {
        console.warn('Usuário sem grupo vinculado');
        setCarregandoGrupo(false);
        return;
      }

      const grupoData = (data as any).grupos as Grupo;
      setGrupo(grupoData);
      setGrupoId(grupoData.id);

      // ✅ carrega nome do membro (apelido por grupo)
      const nomeMemb = (data as any).nome as string | null;
      if (nomeMemb) {
        setNomeUsuarioState(nomeMemb);
      } else {
        // fallback: parte do email antes do @
        const email = sessao?.user?.email ?? '';
        setNomeUsuarioState(email.split('@')[0]);
      }

      await cacheService.salvar(`grupo_${grupoData.id}`, grupoData);
    } catch (e) {
      console.error('Erro ao carregar grupo:', e);
    } finally {
      setCarregandoGrupo(false);
    }
  }

  // ✅ NOVO — carrega todos os membros do grupo
  async function carregarMembros() {
    try {
      const { data, error } = await supabase.rpc('buscar_membros_grupo', {
        p_grupo_id: grupoId,
      });
      if (!error) setMembros((data as Membro[]) ?? []);
    } catch (e) {
      console.error('Erro ao carregar membros:', e);
    }
  }

  async function carregarOrcamento() {
    const val = await cacheService.carregarOrcamento(grupoId);
    if (val !== null) setOrcamentoMensalState(val);
  }

  // ✅ NOVO — atualiza nome do usuário na tabela membros
  async function setNomeUsuario(nome: string) {
    if (!sessao?.user || !grupoId) return;
    await supabase.rpc('atualizar_nome_membro', {
      p_user_id: sessao.user.id,
      p_grupo_id: grupoId,
      p_nome: nome.trim(),
    });
    setNomeUsuarioState(nome.trim());
    await carregarMembros(); // atualiza a lista
  }

  // ✅ NOVO — retorna nome de um usuário pelo ID
  function getNomeMembro(userId: string): string {
    const m = membros.find(m => m.user_id === userId);
    if (m) return m.nome;
    if (sessao?.user?.id === userId) return nomeUsuario;
    return 'Usuário';
  }

  async function sair() {
    await supabase.auth.signOut();
  }

  async function setOrcamentoMensal(valor: number) {
    setOrcamentoMensalState(valor);
    await cacheService.salvarOrcamento(grupoId, valor);
  }

  return (
    <AppContext.Provider value={{
      sessao,
      usuario: sessao?.user ?? null,
      carregandoAuth,
      sair,
      nomeUsuario,       // ✅ NOVO
      setNomeUsuario,    // ✅ NOVO
      grupo,
      grupoId,
      carregandoGrupo,
      membros,           // ✅ NOVO
      getNomeMembro,     // ✅ NOVO
      mesSelecionado, setMesSelecionado,
      anoSelecionado, setAnoSelecionado,
      orcamentoMensal, setOrcamentoMensal,
      filtroTempo, setFiltroTempo,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
