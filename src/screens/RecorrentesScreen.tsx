// src/screens/RecorrentesScreen.tsx

import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  TextInput, Alert, ActivityIndicator, Modal, ScrollView, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Plus, X, Check, CreditCard, ChevronDown,
  Edit2, Trash2, RefreshCw, Calendar, Zap,
} from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { useCartoes } from '../hooks/useCartoes';
import { useRecorrentes } from '../hooks/useRecorrentes';
import { recorrentesService } from '../services/recorrentes.service';
import { CATEGORIAS, getCategoriaById, APP_CONFIG } from '../constants';
import { formatarMoeda } from '../utils';
import CategoriaIcon from '../components/CategoriaIcon';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';
import { Recorrente } from '../types';

const DIAS = Array.from({ length: 31 }, (_, i) => i + 1);

export default function RecorrentesScreen() {
  const nav = useNavigation();
  const { grupoId, usuario, nomeUsuario } = useApp();
  const { cartoes } = useCartoes(grupoId);
  const {
    recorrentes, ativas, totalMensal, proximasVencer,
    carregando, gerando, recarregar, gerarPendentes,
  } = useRecorrentes(grupoId);

  // Modal form
  const [modalVisivel, setModalVisivel] = useState(false);
  const [editando, setEditando] = useState<Recorrente | null>(null);
  const [titulo, setTitulo] = useState('');
  const [valor, setValor] = useState('');
  const [categoria, setCategoria] = useState('contas');
  const [diaVencimento, setDiaVencimento] = useState(5);
  const [cartaoId, setCartaoId] = useState<string | null>(null);
  const [modalCartao, setModalCartao] = useState(false);
  const [modalDia, setModalDia] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const cartaoSelecionado = cartoes.find(c => c.id === cartaoId);

  function abrirModal(rec?: Recorrente) {
    if (rec) {
      setEditando(rec);
      setTitulo(rec.titulo);
      setValor(String(rec.valor));
      setCategoria(rec.categoria);
      setDiaVencimento(rec.dia_vencimento);
      setCartaoId(rec.cartao_id ?? null);
    } else {
      setEditando(null);
      setTitulo('');
      setValor('');
      setCategoria('contas');
      setDiaVencimento(5);
      setCartaoId(null);
    }
    setModalVisivel(true);
  }

  function fecharModal() {
    setModalVisivel(false);
    setEditando(null);
  }

  async function salvar() {
    if (!titulo.trim()) return Alert.alert('Atenção', 'Informe o título.');
    const valorNum = parseFloat(valor.replace(',', '.'));
    if (!valorNum || valorNum <= 0) return Alert.alert('Atenção', 'Informe um valor válido.');

    setSalvando(true);
    try {
      if (editando) {
        await recorrentesService.atualizar(editando.id, {
          titulo: titulo.trim(),
          valor: valorNum,
          categoria,
          dia_vencimento: diaVencimento,
          cartao_id: cartaoId,
        });
      } else {
        await recorrentesService.inserir({
          grupo_id: grupoId,
          criado_por: usuario?.id ?? APP_CONFIG.DEFAULT_USER_ID,
          criado_por_nome: nomeUsuario || null,
          titulo: titulo.trim(),
          valor: valorNum,
          categoria,
          dia_vencimento: diaVencimento,
          cartao_id: cartaoId,
          ativo: true,
        });
      }
      await recarregar();
      fecharModal();
    } catch (e: any) {
      Alert.alert('Erro', e.message ?? 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarExclusao(rec: Recorrente) {
    Alert.alert(
      'Excluir recorrente',
      `Deseja excluir "${rec.titulo}"?\n\nAs transações já geradas não serão afetadas.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir', style: 'destructive',
          onPress: async () => {
            try {
              await recorrentesService.deletar(rec.id);
              recarregar();
            } catch (e: any) {
              Alert.alert('Erro', e.message);
            }
          },
        },
      ]
    );
  }

  async function toggleAtivo(rec: Recorrente) {
    try {
      await recorrentesService.atualizar(rec.id, { ativo: !rec.ativo });
      recarregar();
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    }
  }

  async function gerarAgora() {
    const geradas = await gerarPendentes();
    await recarregar();
    if (geradas > 0) {
      Alert.alert('✅ Geradas!', `${geradas} despesa(s) recorrente(s) lançadas no mês atual.`);
    } else {
      Alert.alert('Tudo em dia!', 'Nenhuma despesa recorrente pendente para gerar.');
    }
  }

  // ── Render ──────────────────────────────────
  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <FlatList
        data={recorrentes}
        keyExtractor={item => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshing={carregando}
        onRefresh={recarregar}
        ListHeaderComponent={() => (
          <View>
            {/* Header */}
            <View style={s.header}>
              <View>
                <Text style={s.titulo}>Recorrentes</Text>
                <Text style={s.subtitulo}>Despesas automáticas todo mês</Text>
              </View>
              <TouchableOpacity style={s.addBtn} onPress={() => abrirModal()}>
                <Plus size={22} color={Colors.textPrimary} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            {/* Card resumo */}
            {ativas.length > 0 && (
              <View style={s.resumoCard}>
                <View style={s.resumoLeft}>
                  <Text style={s.resumoLabel}>Total mensal comprometido</Text>
                  <Text style={s.resumoValor}>{formatarMoeda(totalMensal)}</Text>
                  <Text style={s.resumoSub}>{ativas.length} despesa(s) ativa(s)</Text>
                </View>
                <TouchableOpacity
                  style={[s.gerarBtn, gerando && { opacity: 0.6 }]}
                  onPress={gerarAgora}
                  disabled={gerando}>
                  {gerando
                    ? <ActivityIndicator size="small" color={Colors.textPrimary} />
                    : <Zap size={18} color={Colors.textPrimary} strokeWidth={2.5} />}
                  <Text style={s.gerarBtnText}>
                    {gerando ? 'Gerando...' : 'Gerar agora'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Próximas a vencer */}
            {proximasVencer.length > 0 && (
              <View style={s.alertaCard}>
                <Calendar size={14} color={Colors.primaryDark} />
                <Text style={s.alertaText}>
                  {proximasVencer.length} vence(m) nos próximos 7 dias:{' '}
                  {proximasVencer.map(r => r.titulo).join(', ')}
                </Text>
              </View>
            )}

            {recorrentes.length > 0 && (
              <Text style={s.secaoLabel}>
                {recorrentes.length} configurada(s)
              </Text>
            )}
          </View>
        )}
        ListEmptyComponent={() => (
          !carregando ? (
            <View style={s.vazio}>
              <Text style={s.vazioEmoji}>🔁</Text>
              <Text style={s.vazioTitulo}>Nenhuma despesa recorrente</Text>
              <Text style={s.vazioSub}>
                Cadastre Netflix, academia, aluguel... e elas serão lançadas automaticamente todo mês no dia que você definir.
              </Text>
              <TouchableOpacity style={s.vazioBtnPrimario} onPress={() => abrirModal()}>
                <Plus size={16} color={Colors.textPrimary} />
                <Text style={s.vazioBtnText}>Adicionar primeira recorrente</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
          )
        )}
        renderItem={({ item }) => (
          <RecorrenteCard
            recorrente={item}
            onEdit={() => abrirModal(item)}
            onDelete={() => confirmarExclusao(item)}
            onToggle={() => toggleAtivo(item)}
          />
        )}
      />

      {/* ── MODAL FORM ─────────────────────── */}
      <Modal
        visible={modalVisivel}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={fecharModal}>
        <SafeAreaView style={s.modalSafe} edges={['top', 'bottom']}>
          <View style={s.modalHeader}>
            <TouchableOpacity onPress={fecharModal} style={s.iconBtn}>
              <X size={22} color={Colors.textPrimary} />
            </TouchableOpacity>
            <Text style={s.modalTitulo}>
              {editando ? 'Editar recorrente' : 'Nova recorrente'}
            </Text>
            <TouchableOpacity onPress={salvar} style={s.saveBtn} disabled={salvando}>
              {salvando
                ? <ActivityIndicator size="small" color={Colors.textPrimary} />
                : <Check size={22} color={Colors.textPrimary} />}
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={s.form}
            keyboardShouldPersistTaps="handled">

            {/* Info banner */}
            <View style={s.infoBanner}>
              <RefreshCw size={14} color={Colors.primaryDark} />
              <Text style={s.infoBannerText}>
                Será lançada automaticamente todo mês no dia escolhido, 3 dias antes do vencimento.
              </Text>
            </View>

            {/* Título */}
            <Text style={s.label}>Título</Text>
            <TextInput
              style={s.input}
              value={titulo}
              onChangeText={setTitulo}
              placeholder="Ex: Netflix, Academia, Aluguel..."
              placeholderTextColor={Colors.textMuted}
            />

            {/* Valor */}
            <Text style={s.label}>Valor (R$)</Text>
            <TextInput
              style={[s.input, s.inputGrande]}
              value={valor}
              onChangeText={setValor}
              keyboardType="decimal-pad"
              placeholder="0,00"
              placeholderTextColor={Colors.textMuted}
            />

            {/* Dia de vencimento */}
            <Text style={s.label}>Dia de vencimento todo mês</Text>
            <TouchableOpacity
              style={s.selectorBtn}
              onPress={() => setModalDia(true)}>
              <Calendar size={18} color={Colors.primaryDark} />
              <Text style={s.selectorTexto}>Todo dia {diaVencimento}</Text>
              <ChevronDown size={18} color={Colors.textMuted} />
            </TouchableOpacity>

            {/* Categoria */}
            <Text style={s.label}>Categoria</Text>
            <View style={s.catGrid}>
              {CATEGORIAS.filter(c => c.id !== 'renda').map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={[s.catItem, categoria === cat.id && {
                    borderColor: cat.cor, borderWidth: 2,
                    backgroundColor: `${cat.cor}12`,
                  }]}
                  onPress={() => setCategoria(cat.id)}>
                  <CategoriaIcon iconName={cat.icon} cor={cat.cor} size={16} />
                  <Text style={[s.catLabel, categoria === cat.id && {
                    color: cat.cor, fontWeight: FontWeight.bold,
                  }]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Cartão (opcional) */}
            <Text style={s.label}>
              Cartão {cartoes.length === 0 ? '(nenhum cadastrado)' : '(opcional)'}
            </Text>
            <TouchableOpacity
              style={[s.selectorBtn, cartoes.length === 0 && { opacity: 0.5 }]}
              onPress={() => cartoes.length > 0 && setModalCartao(true)}
              disabled={cartoes.length === 0}>
              <CreditCard size={18} color={cartaoSelecionado ? cartaoSelecionado.cor : Colors.textMuted} />
              <Text style={[s.selectorTexto, !cartaoSelecionado && { color: Colors.textMuted }]}>
                {cartaoSelecionado ? cartaoSelecionado.nome : 'Selecionar cartão'}
              </Text>
              <ChevronDown size={18} color={Colors.textMuted} />
            </TouchableOpacity>
            {cartaoId && (
              <TouchableOpacity onPress={() => setCartaoId(null)} style={{ marginBottom: 12 }}>
                <Text style={{ fontSize: FontSize.xs, color: Colors.despesa, fontWeight: FontWeight.semiBold }}>
                  ✕ Remover cartão
                </Text>
              </TouchableOpacity>
            )}

            {/* Preview */}
            {titulo && valor ? (
              <View style={s.previewCard}>
                <Text style={s.previewLabel}>Próximo lançamento</Text>
                <Text style={s.previewTitulo}>{titulo}</Text>
                <Text style={s.previewValor}>{formatarMoeda(parseFloat(valor.replace(',', '.')) || 0)}</Text>
                <Text style={s.previewDia}>Todo dia {diaVencimento} do mês</Text>
              </View>
            ) : null}

            <TouchableOpacity style={s.submitBtn} onPress={salvar} disabled={salvando}>
              <Text style={s.submitText}>
                {salvando ? 'Salvando...' : editando ? 'Salvar alterações' : 'Criar recorrente'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* ── MODAL DIA ──────────────────────── */}
      <Modal visible={modalDia} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalSheetHeader}>
              <Text style={s.modalSheetTitulo}>Dia do mês</Text>
              <TouchableOpacity onPress={() => setModalDia(false)}>
                <X size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <View style={s.diasGrid}>
                {DIAS.map(d => (
                  <TouchableOpacity
                    key={d}
                    style={[s.diaBtn, diaVencimento === d && s.diaBtnAtivo]}
                    onPress={() => { setDiaVencimento(d); setModalDia(false); }}>
                    <Text style={[s.diaBtnText, diaVencimento === d && s.diaBtnTextAtivo]}>
                      {d}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── MODAL CARTÃO ───────────────────── */}
      <Modal visible={modalCartao} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalSheetHeader}>
              <Text style={s.modalSheetTitulo}>Selecionar Cartão</Text>
              <TouchableOpacity onPress={() => setModalCartao(false)}>
                <X size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {cartoes.map(c => (
              <TouchableOpacity
                key={c.id}
                style={[s.cartaoOpcao, cartaoId === c.id && { backgroundColor: `${c.cor}12` }]}
                onPress={() => { setCartaoId(c.id); setModalCartao(false); }}>
                <View style={[s.cartaoOpcaoIcon, { backgroundColor: `${c.cor}20` }]}>
                  <CreditCard size={20} color={c.cor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.cartaoOpcaoNome}>{c.nome}</Text>
                  <Text style={s.cartaoOpcaoSub}>Vence dia {c.vencimento}</Text>
                </View>
                {cartaoId === c.id && <Check size={20} color={c.cor} />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────
// COMPONENTE CARD
// ─────────────────────────────────────────────
function RecorrenteCard({ recorrente: r, onEdit, onDelete, onToggle }: {
  recorrente: Recorrente;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
}) {
  const cat = getCategoriaById(r.categoria);
  const hoje = new Date().getDate();
  const diasFaltam = r.dia_vencimento - hoje;
  const venceEmBreve = r.ativo && diasFaltam >= 0 && diasFaltam <= 3;

  return (
    <View style={[rc.card, !r.ativo && rc.cardInativo]}>
      <View style={rc.cardHeader}>
        <View style={[rc.iconWrap, { backgroundColor: `${cat.cor}18` }]}>
          <CategoriaIcon iconName={cat.icon} cor={r.ativo ? cat.cor : Colors.textMuted} size={20} />
        </View>
        <View style={rc.info}>
          <Text style={[rc.titulo, !r.ativo && { color: Colors.textMuted }]}>
            {r.titulo}
          </Text>
          <View style={rc.metaRow}>
            <Text style={rc.meta}>Todo dia {r.dia_vencimento}</Text>
            {venceEmBreve && (
              <View style={rc.alertaBadge}>
                <Text style={rc.alertaBadgeText}>
                  {diasFaltam === 0 ? 'Hoje!' : `${diasFaltam}d`}
                </Text>
              </View>
            )}
            {!r.ativo && (
              <View style={rc.inativoBadge}>
                <Text style={rc.inativoBadgeText}>Pausada</Text>
              </View>
            )}
          </View>
          {r.ultima_geracao && (
            <Text style={rc.ultimaGeracao}>
              Última geração: {r.ultima_geracao.split('-').reverse().join('/')}
            </Text>
          )}
        </View>
        <Text style={[rc.valor, !r.ativo && { color: Colors.textMuted }]}>
          {formatarMoeda(r.valor)}
        </Text>
      </View>

      <View style={rc.acoes}>
        <Switch
          value={r.ativo}
          onValueChange={onToggle}
          trackColor={{ false: Colors.border, true: Colors.primary }}
          thumbColor={r.ativo ? Colors.primaryDark : '#FFF'}
          style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
        />
        <TouchableOpacity onPress={onEdit} style={rc.acaoBtn}>
          <Edit2 size={16} color={Colors.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={onDelete} style={rc.acaoBtn}>
          <Trash2 size={16} color={Colors.despesa} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingTop: Spacing.md, paddingBottom: Spacing.sm,
  },
  titulo: { fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold, color: Colors.textPrimary },
  subtitulo: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  addBtn: {
    width: 44, height: 44, borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', ...Shadow.sm,
  },
  resumoCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.textPrimary, borderRadius: BorderRadius.lg,
    marginHorizontal: Spacing.md, padding: Spacing.md, marginBottom: 10, ...Shadow.md,
  },
  resumoLeft: { flex: 1 },
  resumoLabel: { fontSize: FontSize.xs, color: '#AAA' },
  resumoValor: { fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold, color: '#FFF', marginVertical: 2 },
  resumoSub: { fontSize: FontSize.xs, color: '#888' },
  gerarBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.primary, borderRadius: BorderRadius.md,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  gerarBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  alertaCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: Colors.primaryLight, borderRadius: BorderRadius.md,
    marginHorizontal: Spacing.md, padding: 10, marginBottom: 8,
  },
  alertaText: { flex: 1, fontSize: FontSize.xs, color: Colors.primaryDark, lineHeight: 16 },
  secaoLabel: {
    fontSize: FontSize.sm, fontWeight: FontWeight.semiBold,
    color: Colors.textSecondary, paddingHorizontal: Spacing.md, marginBottom: 8,
  },
  vazio: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  vazioEmoji: { fontSize: 56, marginBottom: 16 },
  vazioTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginBottom: 8 },
  vazioSub: {
    fontSize: FontSize.sm, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: 22, marginBottom: 24,
  },
  vazioBtnPrimario: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.primary, borderRadius: BorderRadius.lg,
    paddingHorizontal: 24, paddingVertical: 14,
  },
  vazioBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  // Modal
  modalSafe: { flex: 1, backgroundColor: Colors.background },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  saveBtn: {
    width: 40, height: 40, borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  modalTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  form: { padding: Spacing.md, paddingBottom: 40 },
  infoBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: Colors.primaryLight, borderRadius: BorderRadius.md,
    padding: 10, marginBottom: Spacing.md,
  },
  infoBannerText: { flex: 1, fontSize: FontSize.xs, color: Colors.primaryDark, lineHeight: 18 },
  label: {
    fontSize: FontSize.sm, fontWeight: FontWeight.semiBold,
    color: Colors.textSecondary, marginBottom: 8, marginTop: 4,
  },
  input: {
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14, fontSize: FontSize.md,
    color: Colors.textPrimary, backgroundColor: Colors.surface, marginBottom: Spacing.md,
  },
  inputGrande: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, textAlign: 'center' },
  selectorBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14,
    backgroundColor: Colors.surface, marginBottom: Spacing.md,
  },
  selectorTexto: { flex: 1, fontSize: FontSize.md, color: Colors.textPrimary, fontWeight: FontWeight.semiBold },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md },
  catItem: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: BorderRadius.full,
    borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface,
  },
  catLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.medium, color: Colors.textSecondary },
  previewCard: {
    backgroundColor: Colors.primaryLight, borderRadius: BorderRadius.lg,
    padding: Spacing.md, marginBottom: Spacing.md, alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.primary,
  },
  previewLabel: { fontSize: FontSize.xs, color: Colors.primaryDark, marginBottom: 4 },
  previewTitulo: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  previewValor: { fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold, color: Colors.despesa, marginVertical: 4 },
  previewDia: { fontSize: FontSize.xs, color: Colors.primaryDark },
  submitBtn: {
    backgroundColor: Colors.primary, borderRadius: BorderRadius.lg,
    paddingVertical: 18, alignItems: 'center', ...Shadow.md,
  },
  submitText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  // Modal dia
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: Colors.background, borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl, padding: Spacing.md, paddingBottom: 40,
    maxHeight: '70%',
  },
  modalSheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: Spacing.md,
  },
  modalSheetTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  diasGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  diaBtn: {
    width: 52, height: 52, borderRadius: BorderRadius.md,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
  },
  diaBtnAtivo: { backgroundColor: Colors.primary, borderColor: Colors.primaryDark },
  diaBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.semiBold, color: Colors.textSecondary },
  diaBtnTextAtivo: { color: Colors.textPrimary },
  cartaoOpcao: {
    flexDirection: 'row', alignItems: 'center', padding: Spacing.md,
    borderRadius: BorderRadius.md, marginBottom: 8,
  },
  cartaoOpcaoIcon: {
    width: 44, height: 44, borderRadius: BorderRadius.md,
    alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md,
  },
  cartaoOpcaoNome: { fontSize: FontSize.md, fontWeight: FontWeight.semiBold, color: Colors.textPrimary },
  cartaoOpcaoSub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
});

const rc = StyleSheet.create({
  card: {
    backgroundColor: Colors.cardBg, borderRadius: BorderRadius.md,
    marginHorizontal: Spacing.md, marginBottom: 10,
    padding: Spacing.md, ...Shadow.sm,
  },
  cardInativo: { opacity: 0.6, backgroundColor: Colors.surface },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  iconWrap: {
    width: 44, height: 44, borderRadius: BorderRadius.md,
    alignItems: 'center', justifyContent: 'center', marginRight: Spacing.md,
  },
  info: { flex: 1, marginRight: 8 },
  titulo: { fontSize: FontSize.md, fontWeight: FontWeight.semiBold, color: Colors.textPrimary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  meta: { fontSize: FontSize.xs, color: Colors.textMuted },
  alertaBadge: {
    backgroundColor: Colors.primaryLight, paddingHorizontal: 6,
    paddingVertical: 2, borderRadius: BorderRadius.full,
  },
  alertaBadgeText: { fontSize: 10, color: Colors.primaryDark, fontWeight: FontWeight.bold },
  inativoBadge: {
    backgroundColor: Colors.surface, paddingHorizontal: 6,
    paddingVertical: 2, borderRadius: BorderRadius.full,
    borderWidth: 1, borderColor: Colors.border,
  },
  inativoBadgeText: { fontSize: 10, color: Colors.textMuted },
  ultimaGeracao: { fontSize: 10, color: Colors.renda, marginTop: 2 },
  valor: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.despesa },
  acoes: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 8,
  },
  acaoBtn: {
    width: 36, height: 36, alignItems: 'center',
    justifyContent: 'center', marginLeft: 'auto' as any,
  },
});
