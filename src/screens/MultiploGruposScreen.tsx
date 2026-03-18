// src/screens/MultiploGruposScreen.tsx
// Trocar entre múltiplos grupos sem sair da conta

import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, FlatList, TextInput, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Check, Plus, Users, LogIn, ChevronRight } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { supabase } from '../supabase/client';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';

interface GrupoItem {
  grupo_id: string;
  grupo_nome: string;
  codigo_convite: string;
  total_membros: number;
}

export default function MultiploGruposScreen() {
  const nav = useNavigation();
  const { grupoId, usuario, trocarGrupo } = useApp() as any;

  const [grupos, setGrupos] = useState<GrupoItem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [modalEntrar, setModalEntrar] = useState(false);
  const [modalCriar, setModalCriar] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [nomeGrupo, setNomeGrupo] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => { carregar(); }, []);

  async function carregar() {
    if (!usuario) return;
    setCarregando(true);
    try {
      const { data, error } = await supabase.rpc('listar_grupos_usuario', {
        p_user_id: usuario.id,
      });
      if (!error) setGrupos((data as GrupoItem[]) ?? []);
    } finally {
      setCarregando(false);
    }
  }

  async function entrarGrupo() {
    if (!codigo.trim()) return Alert.alert('Atenção', 'Informe o código do grupo.');
    setSalvando(true);
    try {
      const cod = codigo.trim().toUpperCase();
      const { data: grupo, error } = await supabase
        .from('grupos')
        .select('id, nome')
        .or(`codigo_convite.eq.${cod},id.eq.${codigo.trim()}`)
        .maybeSingle();

      if (error || !grupo) throw new Error('Grupo não encontrado.');

      // Verifica se já é membro
      const { data: membro } = await supabase
        .from('membros')
        .select('id')
        .eq('user_id', usuario.id)
        .eq('grupo_id', grupo.id)
        .maybeSingle();

      if (membro) {
        Alert.alert('Atenção', 'Você já faz parte deste grupo!');
        setModalEntrar(false);
        return;
      }

      const { error: errMembro } = await supabase.rpc('inserir_membro', {
        p_user_id: usuario.id,
        p_grupo_id: grupo.id,
      });
      if (errMembro) throw errMembro;

      await carregar();
      setModalEntrar(false);
      setCodigo('');
      Alert.alert('✅ Entrou!', `Você agora faz parte do grupo "${grupo.nome}".`);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function criarGrupo() {
    if (!nomeGrupo.trim()) return Alert.alert('Atenção', 'Informe o nome do grupo.');
    setSalvando(true);
    try {
      const codigoConvite = Math.random().toString(36).substring(2, 8).toUpperCase();
      const { data: grupo, error } = await supabase
        .from('grupos')
        .insert({ nome: nomeGrupo.trim(), codigo_convite: codigoConvite })
        .select()
        .single();
      if (error) throw error;

      const { error: errMembro } = await supabase.rpc('inserir_membro', {
        p_user_id: usuario.id,
        p_grupo_id: grupo.id,
      });
      if (errMembro) throw errMembro;

      await carregar();
      setModalCriar(false);
      setNomeGrupo('');
      Alert.alert('✅ Criado!', `Grupo "${grupo.nome}" criado! Código: ${codigoConvite}`);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function selecionarGrupo(grupo: GrupoItem) {
    if (grupo.grupo_id === grupoId) {
      nav.goBack();
      return;
    }
    // Chama trocarGrupo do AppContext (precisa implementar)
    if (typeof trocarGrupo === 'function') {
      await trocarGrupo(grupo.grupo_id, grupo.grupo_nome);
    }
    nav.goBack();
  }

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => nav.goBack()} style={s.iconBtn}>
          <X size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.titulo}>Meus Grupos</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={grupos}
        keyExtractor={g => g.grupo_id}
        contentContainerStyle={{ padding: Spacing.md, paddingBottom: 120 }}
        refreshing={carregando}
        onRefresh={carregar}
        ListEmptyComponent={() => (
          !carregando ? (
            <View style={s.vazio}>
              <Users size={48} color={Colors.textMuted} />
              <Text style={s.vazioText}>Nenhum grupo encontrado</Text>
            </View>
          ) : <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
        )}
        renderItem={({ item }) => {
          const ativo = item.grupo_id === grupoId;
          return (
            <TouchableOpacity
              style={[s.grupoCard, ativo && s.grupoCardAtivo]}
              onPress={() => selecionarGrupo(item)}
              activeOpacity={0.7}>
              <View style={[s.grupoIcon, { backgroundColor: ativo ? Colors.primaryLight : Colors.surface }]}>
                <Users size={20} color={ativo ? Colors.primaryDark : Colors.textSecondary} />
              </View>
              <View style={s.grupoInfo}>
                <Text style={[s.grupoNome, ativo && { color: Colors.primaryDark }]}>{item.grupo_nome}</Text>
                <Text style={s.grupoMembros}>{item.total_membros} membro(s) · #{item.codigo_convite}</Text>
              </View>
              {ativo
                ? <Check size={20} color={Colors.primaryDark} />
                : <ChevronRight size={18} color={Colors.textMuted} />}
            </TouchableOpacity>
          );
        }}
      />

      {/* Botões de ação */}
      <View style={s.acoesBarra}>
        <TouchableOpacity style={s.acaoBtn} onPress={() => setModalEntrar(true)}>
          <LogIn size={16} color={Colors.textPrimary} />
          <Text style={s.acaoBtnText}>Entrar em grupo</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.acaoBtn, { backgroundColor: Colors.primaryLight }]} onPress={() => setModalCriar(true)}>
          <Plus size={16} color={Colors.primaryDark} />
          <Text style={[s.acaoBtnText, { color: Colors.primaryDark }]}>Criar grupo</Text>
        </TouchableOpacity>
      </View>

      {/* Modal entrar */}
      <Modal visible={modalEntrar} animationType="slide" transparent onRequestClose={() => setModalEntrar(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitulo}>Entrar em grupo</Text>
              <TouchableOpacity onPress={() => setModalEntrar(false)}><X size={22} color={Colors.textPrimary} /></TouchableOpacity>
            </View>
            <Text style={s.label}>Código do grupo</Text>
            <TextInput
              style={s.input} value={codigo} onChangeText={setCodigo}
              placeholder="Ex: AC031B" placeholderTextColor={Colors.textMuted}
              autoCapitalize="characters" autoCorrect={false} autoFocus
            />
            <TouchableOpacity style={s.submitBtn} onPress={entrarGrupo} disabled={salvando}>
              {salvando ? <ActivityIndicator color={Colors.textPrimary} /> : <Text style={s.submitText}>Entrar no grupo</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal criar */}
      <Modal visible={modalCriar} animationType="slide" transparent onRequestClose={() => setModalCriar(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitulo}>Criar novo grupo</Text>
              <TouchableOpacity onPress={() => setModalCriar(false)}><X size={22} color={Colors.textPrimary} /></TouchableOpacity>
            </View>
            <Text style={s.label}>Nome do grupo</Text>
            <TextInput
              style={s.input} value={nomeGrupo} onChangeText={setNomeGrupo}
              placeholder="Ex: Trabalho, República..." placeholderTextColor={Colors.textMuted}
              autoFocus
            />
            <TouchableOpacity style={s.submitBtn} onPress={criarGrupo} disabled={salvando}>
              {salvando ? <ActivityIndicator color={Colors.textPrimary} /> : <Text style={s.submitText}>Criar grupo</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  grupoCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.cardBg, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: 8, borderWidth: 1, borderColor: Colors.border, ...Shadow.sm },
  grupoCardAtivo: { borderColor: Colors.primary, borderWidth: 1.5, backgroundColor: Colors.primaryLight },
  grupoIcon: { width: 44, height: 44, borderRadius: BorderRadius.md, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  grupoInfo: { flex: 1 },
  grupoNome: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  grupoMembros: { fontSize: FontSize.xs, color: Colors.textMuted, marginTop: 2 },
  vazio: { alignItems: 'center', paddingTop: 60, gap: 12 },
  vazioText: { fontSize: FontSize.md, color: Colors.textMuted },
  acoesBarra: { flexDirection: 'row', gap: 10, padding: Spacing.md, backgroundColor: Colors.background, borderTopWidth: 1, borderTopColor: Colors.border },
  acaoBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: Colors.surface, borderRadius: BorderRadius.md, paddingVertical: 14, borderWidth: 1, borderColor: Colors.border },
  acaoBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.background, borderTopLeftRadius: BorderRadius.xl, borderTopRightRadius: BorderRadius.xl, padding: Spacing.md, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  modalTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  label: { fontSize: FontSize.sm, fontWeight: FontWeight.semiBold, color: Colors.textSecondary, marginBottom: 8 },
  input: { borderWidth: 1.5, borderColor: Colors.border, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, paddingVertical: 14, fontSize: FontSize.md, color: Colors.textPrimary, backgroundColor: Colors.surface, marginBottom: Spacing.md },
  submitBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 16, alignItems: 'center', ...Shadow.md },
  submitText: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
});
