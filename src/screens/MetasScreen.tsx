// src/screens/MetasScreen.tsx
// Metas por categoria — orçamento mensal por categoria com alertas

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  TextInput, Alert, ActivityIndicator, Modal, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, X, Check, Target, Trash2, Edit2, AlertTriangle } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { useTransacoes } from '../hooks/useTransacoes';
import { metasService } from '../services/metas.service';
import { getCategoriaById, CATEGORIAS } from '../constants';
import { formatarMoeda } from '../utils';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';
import CategoriaIcon from '../components/CategoriaIcon';
import { Meta } from '../types';

export default function MetasScreen() {
  const { grupoId, mesSelecionado, anoSelecionado, usuario } = useApp();
  const { transacoes } = useTransacoes({ grupoId, mes: mesSelecionado, ano: anoSelecionado });

  const [metas, setMetas] = useState<Meta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [modalVisivel, setModalVisivel] = useState(false);
  const [editando, setEditando] = useState<Meta | null>(null);
  const [categoriaSel, setCategoriaSel] = useState('comida');
  const [valorLimite, setValorLimite] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    if (!grupoId) return;
    setCarregando(true);
    try {
      const data = await metasService.buscarPorMes(grupoId, mesSelecionado, anoSelecionado);
      setMetas(data);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setCarregando(false);
    }
  }, [grupoId, mesSelecionado, anoSelecionado]);

  useEffect(() => { carregar(); }, [carregar]);

  // Gasto real por categoria no mês
  const gastosPorCat: Record<string, number> = {};
  transacoes.filter(t => t.tipo === 'despesa').forEach(t => {
    gastosPorCat[t.categoria] = (gastosPorCat[t.categoria] ?? 0) + t.valor;
  });

  function abrirModal(meta?: Meta) {
    if (meta) {
      setEditando(meta);
      setCategoriaSel(meta.categoria);
      setValorLimite(String(meta.valor_limite));
    } else {
      setEditando(null);
      setCategoriaSel('comida');
      setValorLimite('');
    }
    setModalVisivel(true);
  }

  async function salvar() {
    const val = parseFloat(valorLimite.replace(',', '.'));
    if (!val || val <= 0) return Alert.alert('Atenção', 'Informe um valor válido.');
    setSalvando(true);
    try {
      await metasService.salvar({
        grupo_id: grupoId,
        criado_por: usuario?.id ?? '',
        categoria: categoriaSel,
        valor_limite: val,
        mes: mesSelecionado,
        ano: anoSelecionado,
      });
      await carregar();
      setModalVisivel(false);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(meta: Meta) {
    Alert.alert('Excluir meta', `Deseja excluir a meta de ${getCategoriaById(meta.categoria).label}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        await metasService.deletar(meta.id);
        carregar();
      }},
    ]);
  }

  // Resumo geral
  const totalLimite = metas.reduce((a, m) => a + m.valor_limite, 0);
  const totalGasto = metas.reduce((a, m) => a + (gastosPorCat[m.categoria] ?? 0), 0);
  const metasUltrapassadas = metas.filter(m => (gastosPorCat[m.categoria] ?? 0) > m.valor_limite).length;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <FlatList
        data={metas}
        keyExtractor={i => i.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshing={carregando}
        onRefresh={carregar}
        ListHeaderComponent={() => (
          <View>
            <View style={s.header}>
              <View>
                <Text style={s.titulo}>Metas</Text>
                <Text style={s.subtitulo}>Orçamento por categoria</Text>
              </View>
              <TouchableOpacity style={s.addBtn} onPress={() => abrirModal()}>
                <Plus size={22} color={Colors.textPrimary} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            {metas.length > 0 && (
              <View style={s.resumoCard}>
                <View style={s.resumoItem}>
                  <Text style={s.resumoLabel}>Orçado</Text>
                  <Text style={s.resumoValor}>{formatarMoeda(totalLimite)}</Text>
                </View>
                <View style={s.resumoDivider} />
                <View style={s.resumoItem}>
                  <Text style={s.resumoLabel}>Gasto</Text>
                  <Text style={[s.resumoValor, { color: Colors.despesa }]}>{formatarMoeda(totalGasto)}</Text>
                </View>
                <View style={s.resumoDivider} />
                <View style={s.resumoItem}>
                  <Text style={s.resumoLabel}>Restante</Text>
                  <Text style={[s.resumoValor, { color: Colors.renda }]}>{formatarMoeda(totalLimite - totalGasto)}</Text>
                </View>
              </View>
            )}

            {metasUltrapassadas > 0 && (
              <View style={s.alertaGeral}>
                <AlertTriangle size={14} color={Colors.despesa} />
                <Text style={s.alertaGeralText}>
                  {metasUltrapassadas} meta(s) ultrapassada(s) este mês!
                </Text>
              </View>
            )}

            {metas.length > 0 && <Text style={s.secaoLabel}>{metas.length} meta(s) configurada(s)</Text>}
          </View>
        )}
        ListEmptyComponent={() => (
          !carregando ? (
            <View style={s.vazio}>
              <Text style={s.vazioEmoji}>🎯</Text>
              <Text style={s.vazioTitulo}>Nenhuma meta definida</Text>
              <Text style={s.vazioSub}>
                Defina um limite de gastos por categoria e receba alertas ao ultrapassar.
              </Text>
              <TouchableOpacity style={s.vazioBtnPrimario} onPress={() => abrirModal()}>
                <Plus size={16} color={Colors.textPrimary} />
                <Text style={s.vazioBtnText}>Definir primeira meta</Text>
              </TouchableOpacity>
            </View>
          ) : <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
        )}
        renderItem={({ item: meta }) => {
          const cat = getCategoriaById(meta.categoria);
          const gasto = gastosPorCat[meta.categoria] ?? 0;
          const perc = Math.min((gasto / meta.valor_limite) * 100, 100);
          const ultrapassou = gasto > meta.valor_limite;
          const quaseNo = perc >= 80 && !ultrapassou;

          return (
            <View style={[s.metaCard, ultrapassou && s.metaCardAlerta]}>
              <View style={s.metaHeader}>
                <View style={[s.metaIconWrap, { backgroundColor: `${cat.cor}18` }]}>
                  <CategoriaIcon iconName={cat.icon} cor={cat.cor} size={20} />
                </View>
                <View style={s.metaInfo}>
                  <Text style={s.metaNome}>{cat.label}</Text>
                  <Text style={s.metaValores}>
                    {formatarMoeda(gasto)} / {formatarMoeda(meta.valor_limite)}
                  </Text>
                </View>
                <View style={s.metaAcoes}>
                  {ultrapassou && <AlertTriangle size={14} color={Colors.despesa} />}
                  <TouchableOpacity onPress={() => abrirModal(meta)} style={s.acaoBtn}>
                    <Edit2 size={15} color={Colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => excluir(meta)} style={s.acaoBtn}>
                    <Trash2 size={15} color={Colors.despesa} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={s.barraFundo}>
                <View style={[s.barraFill, {
                  width: `${perc}%` as any,
                  backgroundColor: ultrapassou ? Colors.despesa : quaseNo ? '#F39C12' : cat.cor,
                }]} />
              </View>

              <View style={s.metaRodape}>
                <Text style={[s.metaPerc, {
                  color: ultrapassou ? Colors.despesa : quaseNo ? '#F39C12' : Colors.textMuted,
                }]}>
                  {perc.toFixed(0)}% utilizado
                </Text>
                <Text style={[s.metaRestante, { color: ultrapassou ? Colors.despesa : Colors.renda }]}>
                  {ultrapassou
                    ? `${formatarMoeda(gasto - meta.valor_limite)} acima`
                    : `${formatarMoeda(meta.valor_limite - gasto)} restante`}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {/* Modal */}
      <Modal visible={modalVisivel} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalVisivel(false)}>
        <SafeAreaView style={s.modalSafe} edges={['top', 'bottom']}>
          <View style={s.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisivel(false)} style={s.iconBtn}>
              <X size={22} color={Colors.textPrimary} />
            </TouchableOpacity>
            <Text style={s.modalTitulo}>{editando ? 'Editar meta' : 'Nova meta'}</Text>
            <TouchableOpacity onPress={salvar} style={s.saveBtn} disabled={salvando}>
              {salvando ? <ActivityIndicator size="small" color={Colors.textPrimary} />
                : <Check size={22} color={Colors.textPrimary} />}
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={s.form} keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Valor limite (R$)</Text>
            <TextInput
              style={[s.input, s.inputGrande]}
              value={valorLimite}
              onChangeText={setValorLimite}
              keyboardType="decimal-pad"
              placeholder="0,00"
              placeholderTextColor={Colors.textMuted}
              autoFocus
            />

            <Text style={s.label}>Categoria</Text>
            <View style={s.catGrid}>
              {CATEGORIAS.filter(c => c.id !== 'renda').map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={[s.catItem, categoriaSel === cat.id && {
                    borderColor: cat.cor, borderWidth: 2, backgroundColor: `${cat.cor}12`,
                  }]}
                  onPress={() => setCategoriaSel(cat.id)}>
                  <CategoriaIcon iconName={cat.icon} cor={cat.cor} size={16} />
                  <Text style={[s.catLabel, categoriaSel === cat.id && { color: cat.cor, fontWeight: FontWeight.bold }]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={s.submitBtn} onPress={salvar} disabled={salvando}>
              <Text style={s.submitText}>{salvando ? 'Salvando...' : 'Salvar meta'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.md, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  titulo: { fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold, color: Colors.textPrimary },
  subtitulo: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  addBtn: { width: 44, height: 44, borderRadius: BorderRadius.full, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', ...Shadow.sm },
  resumoCard: { flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, marginHorizontal: Spacing.md, padding: Spacing.md, marginBottom: 10, borderWidth: 1, borderColor: Colors.border },
  resumoItem: { flex: 1, alignItems: 'center' },
  resumoDivider: { width: 1, backgroundColor: Colors.border },
  resumoLabel: { fontSize: FontSize.xs, color: Colors.textMuted, marginBottom: 4 },
  resumoValor: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  alertaGeral: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.despesaLight, borderRadius: BorderRadius.md, marginHorizontal: Spacing.md, padding: 10, marginBottom: 8 },
  alertaGeralText: { fontSize: FontSize.xs, color: Colors.despesa, fontWeight: FontWeight.semiBold },
  secaoLabel: { fontSize: FontSize.sm, color: Colors.textSecondary, paddingHorizontal: Spacing.md, marginBottom: 8 },
  metaCard: { backgroundColor: Colors.cardBg, borderRadius: BorderRadius.md, marginHorizontal: Spacing.md, marginBottom: 10, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadow.sm },
  metaCardAlerta: { borderColor: Colors.despesa, borderWidth: 1.5 },
  metaHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  metaIconWrap: { width: 40, height: 40, borderRadius: BorderRadius.md, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  metaInfo: { flex: 1 },
  metaNome: { fontSize: FontSize.md, fontWeight: FontWeight.semiBold, color: Colors.textPrimary },
  metaValores: { fontSize: FontSize.xs, color: Colors.textMuted, marginTop: 2 },
  metaAcoes: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  acaoBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  barraFundo: { height: 6, backgroundColor: Colors.border, borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  barraFill: { height: 6, borderRadius: 3 },
  metaRodape: { flexDirection: 'row', justifyContent: 'space-between' },
  metaPerc: { fontSize: FontSize.xs },
  metaRestante: { fontSize: FontSize.xs, fontWeight: FontWeight.semiBold },
  vazio: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  vazioEmoji: { fontSize: 56, marginBottom: 16 },
  vazioTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginBottom: 8 },
  vazioSub: { fontSize: FontSize.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  vazioBtnPrimario: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingHorizontal: 24, paddingVertical: 14 },
  vazioBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  modalSafe: { flex: 1, backgroundColor: Colors.background },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  saveBtn: { width: 40, height: 40, borderRadius: BorderRadius.full, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  modalTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  form: { padding: Spacing.md, paddingBottom: 40 },
  label: { fontSize: FontSize.sm, fontWeight: FontWeight.semiBold, color: Colors.textSecondary, marginBottom: 8, marginTop: 4 },
  input: { borderWidth: 1.5, borderColor: Colors.border, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, paddingVertical: 14, fontSize: FontSize.md, color: Colors.textPrimary, backgroundColor: Colors.surface, marginBottom: Spacing.md },
  inputGrande: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, textAlign: 'center' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md },
  catItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: BorderRadius.full, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface },
  catLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.medium, color: Colors.textSecondary },
  submitBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 18, alignItems: 'center', ...Shadow.md },
  submitText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
});
