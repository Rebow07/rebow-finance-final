// src/screens/ReservasScreen.tsx

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  TextInput, Alert, ActivityIndicator, Modal, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Plus, X, Check, Target, Trash2, Edit2,
  TrendingUp, TrendingDown, ChevronDown,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { reservasService } from '../services/reservas.service';
import { formatarMoeda } from '../utils';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';
import { Reserva } from '../types';

const ICONES = ['Target', 'Home', 'Car', 'Plane', 'GraduationCap', 'Heart', 'Shield', 'Star'];
const CORES = ['#27AE60', '#2980B9', '#8E44AD', '#E67E22', '#E74C3C', '#16A085', '#F39C12', '#1ABC9C'];

export default function ReservasScreen() {
  const { grupoId, usuario } = useApp();
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [modalForm, setModalForm] = useState(false);
  const [modalMovimento, setModalMovimento] = useState<Reserva | null>(null);
  const [editando, setEditando] = useState<Reserva | null>(null);

  // Form
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valorObjetivo, setValorObjetivo] = useState('');
  const [cor, setCor] = useState(CORES[0]);
  const [salvando, setSalvando] = useState(false);

  // Movimento
  const [tipoMov, setTipoMov] = useState<'deposito' | 'saque'>('deposito');
  const [valorMov, setValorMov] = useState('');
  const [descMov, setDescMov] = useState('');
  const [movendo, setMovendo] = useState(false);

  const carregar = useCallback(async () => {
    if (!grupoId) return;
    setCarregando(true);
    try {
      const data = await reservasService.buscarPorGrupo(grupoId);
      setReservas(data);
    } finally {
      setCarregando(false);
    }
  }, [grupoId]);

  useEffect(() => { carregar(); }, [carregar]);

  function abrirForm(res?: Reserva) {
    if (res) {
      setEditando(res);
      setNome(res.nome);
      setDescricao(res.descricao ?? '');
      setValorObjetivo(String(res.valor_objetivo));
      setCor(res.cor);
    } else {
      setEditando(null);
      setNome(''); setDescricao(''); setValorObjetivo(''); setCor(CORES[0]);
    }
    setModalForm(true);
  }

  async function salvarForm() {
    if (!nome.trim()) return Alert.alert('Atenção', 'Informe o nome.');
    const val = parseFloat(valorObjetivo.replace(',', '.'));
    if (!val || val <= 0) return Alert.alert('Atenção', 'Informe um valor objetivo válido.');
    setSalvando(true);
    try {
      if (editando) {
        await reservasService.atualizar(editando.id, { nome: nome.trim(), descricao, valor_objetivo: val, cor });
      } else {
        await reservasService.inserir({ grupo_id: grupoId, criado_por: usuario?.id ?? '', nome: nome.trim(), descricao, valor_objetivo: val, cor, icone: 'Target', ativo: true });
      }
      await carregar();
      setModalForm(false);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarMovimento() {
    if (!modalMovimento) return;
    const val = parseFloat(valorMov.replace(',', '.'));
    if (!val || val <= 0) return Alert.alert('Atenção', 'Informe um valor válido.');
    setMovendo(true);
    try {
      await reservasService.mover(modalMovimento.id, grupoId, usuario?.id ?? '', tipoMov, val, descMov || undefined);
      await carregar();
      setModalMovimento(null);
      setValorMov(''); setDescMov('');
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setMovendo(false);
    }
  }

  async function excluir(res: Reserva) {
    Alert.alert('Excluir reserva', `Deseja excluir "${res.nome}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        await reservasService.deletar(res.id);
        carregar();
      }},
    ]);
  }

  const totalReservado = reservas.reduce((a, r) => a + r.valor_atual, 0);
  const totalObjetivo = reservas.reduce((a, r) => a + r.valor_objetivo, 0);

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <FlatList
        data={reservas}
        keyExtractor={i => i.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshing={carregando}
        onRefresh={carregar}
        ListHeaderComponent={() => (
          <View>
            <View style={s.header}>
              <View>
                <Text style={s.titulo}>Reservas</Text>
                <Text style={s.subtitulo}>Objetivos e poupanças</Text>
              </View>
              <TouchableOpacity style={s.addBtn} onPress={() => abrirForm()}>
                <Plus size={22} color={Colors.textPrimary} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            {reservas.length > 0 && (
              <View style={s.resumoCard}>
                <View style={s.resumoItem}>
                  <Text style={s.resumoLabel}>Guardado</Text>
                  <Text style={[s.resumoValor, { color: Colors.renda }]}>{formatarMoeda(totalReservado)}</Text>
                </View>
                <View style={s.resumoDivider} />
                <View style={s.resumoItem}>
                  <Text style={s.resumoLabel}>Objetivo total</Text>
                  <Text style={s.resumoValor}>{formatarMoeda(totalObjetivo)}</Text>
                </View>
                <View style={s.resumoDivider} />
                <View style={s.resumoItem}>
                  <Text style={s.resumoLabel}>Progresso</Text>
                  <Text style={[s.resumoValor, { color: Colors.primary }]}>
                    {totalObjetivo > 0 ? ((totalReservado / totalObjetivo) * 100).toFixed(0) : 0}%
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}
        ListEmptyComponent={() => (
          !carregando ? (
            <View style={s.vazio}>
              <Text style={s.vazioEmoji}>🏦</Text>
              <Text style={s.vazioTitulo}>Nenhuma reserva criada</Text>
              <Text style={s.vazioSub}>Crie objetivos financeiros e acompanhe seu progresso mês a mês.</Text>
              <TouchableOpacity style={s.vazioBtnPrimario} onPress={() => abrirForm()}>
                <Plus size={16} color={Colors.textPrimary} />
                <Text style={s.vazioBtnText}>Criar primeira reserva</Text>
              </TouchableOpacity>
            </View>
          ) : <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
        )}
        renderItem={({ item: res }) => {
          const perc = Math.min((res.valor_atual / res.valor_objetivo) * 100, 100);
          const concluida = res.valor_atual >= res.valor_objetivo;
          return (
            <View style={s.reservaCard}>
              <View style={s.reservaHeader}>
                <View style={[s.reservaIconWrap, { backgroundColor: `${res.cor}22` }]}>
                  <Target size={22} color={res.cor} />
                </View>
                <View style={s.reservaInfo}>
                  <Text style={s.reservaNome}>{res.nome}</Text>
                  {res.descricao ? <Text style={s.reservaDesc} numberOfLines={1}>{res.descricao}</Text> : null}
                </View>
                <View style={s.reservaAcoes}>
                  <TouchableOpacity onPress={() => abrirForm(res)} style={s.acaoBtn}>
                    <Edit2 size={14} color={Colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => excluir(res)} style={s.acaoBtn}>
                    <Trash2 size={14} color={Colors.despesa} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={s.reservaValores}>
                <Text style={[s.reservaAtual, { color: res.cor }]}>{formatarMoeda(res.valor_atual)}</Text>
                <Text style={s.reservaObjetivo}>de {formatarMoeda(res.valor_objetivo)}</Text>
                {concluida && <Text style={s.reservaConcluida}>✅ Concluído!</Text>}
              </View>

              <View style={s.barraFundo}>
                <View style={[s.barraFill, { width: `${perc}%` as any, backgroundColor: res.cor }]} />
              </View>
              <Text style={s.reservaPerc}>{perc.toFixed(0)}% do objetivo</Text>

              <View style={s.reservaBtns}>
                <TouchableOpacity
                  style={[s.movBtn, { backgroundColor: Colors.rendaLight }]}
                  onPress={() => { setTipoMov('deposito'); setModalMovimento(res); }}>
                  <TrendingUp size={14} color={Colors.renda} />
                  <Text style={[s.movBtnText, { color: Colors.renda }]}>Depositar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.movBtn, { backgroundColor: Colors.despesaLight }]}
                  onPress={() => { setTipoMov('saque'); setModalMovimento(res); }}>
                  <TrendingDown size={14} color={Colors.despesa} />
                  <Text style={[s.movBtnText, { color: Colors.despesa }]}>Retirar</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Modal Form */}
      <Modal visible={modalForm} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setModalForm(false)}>
        <SafeAreaView style={s.modalSafe} edges={['top', 'bottom']}>
          <View style={s.modalHeader}>
            <TouchableOpacity onPress={() => setModalForm(false)} style={s.iconBtn}><X size={22} color={Colors.textPrimary} /></TouchableOpacity>
            <Text style={s.modalTitulo}>{editando ? 'Editar reserva' : 'Nova reserva'}</Text>
            <TouchableOpacity onPress={salvarForm} style={s.saveBtn} disabled={salvando}>
              {salvando ? <ActivityIndicator size="small" color={Colors.textPrimary} /> : <Check size={22} color={Colors.textPrimary} />}
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={s.form} keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Nome</Text>
            <TextInput style={s.input} value={nome} onChangeText={setNome} placeholder="Ex: Fundo de emergência, Viagem..." placeholderTextColor={Colors.textMuted} />
            <Text style={s.label}>Descrição (opcional)</Text>
            <TextInput style={s.input} value={descricao} onChangeText={setDescricao} placeholder="Ex: 6 meses de despesas fixas" placeholderTextColor={Colors.textMuted} />
            <Text style={s.label}>Valor objetivo (R$)</Text>
            <TextInput style={[s.input, s.inputGrande]} value={valorObjetivo} onChangeText={setValorObjetivo} keyboardType="decimal-pad" placeholder="0,00" placeholderTextColor={Colors.textMuted} />
            <Text style={s.label}>Cor</Text>
            <View style={s.coresRow}>
              {CORES.map(c => (
                <TouchableOpacity key={c} style={[s.corBtn, { backgroundColor: c }, cor === c && s.corBtnSel]} onPress={() => setCor(c)}>
                  {cor === c && <Check size={14} color="#FFF" />}
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={s.submitBtn} onPress={salvarForm} disabled={salvando}>
              <Text style={s.submitText}>{salvando ? 'Salvando...' : 'Salvar reserva'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Modal Movimento */}
      <Modal visible={!!modalMovimento} animationType="slide" transparent onRequestClose={() => setModalMovimento(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalSheetHeader}>
              <Text style={s.modalSheetTitulo}>
                {tipoMov === 'deposito' ? '💰 Depositar' : '💸 Retirar'} — {modalMovimento?.nome}
              </Text>
              <TouchableOpacity onPress={() => setModalMovimento(null)}><X size={22} color={Colors.textPrimary} /></TouchableOpacity>
            </View>
            <View style={s.tipoRow}>
              <TouchableOpacity style={[s.tipoBtn, tipoMov === 'deposito' && { backgroundColor: Colors.rendaLight, borderColor: Colors.renda }]} onPress={() => setTipoMov('deposito')}>
                <TrendingUp size={14} color={tipoMov === 'deposito' ? Colors.renda : Colors.textMuted} />
                <Text style={[s.tipoBtnText, tipoMov === 'deposito' && { color: Colors.renda }]}>Depositar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.tipoBtn, tipoMov === 'saque' && { backgroundColor: Colors.despesaLight, borderColor: Colors.despesa }]} onPress={() => setTipoMov('saque')}>
                <TrendingDown size={14} color={tipoMov === 'saque' ? Colors.despesa : Colors.textMuted} />
                <Text style={[s.tipoBtnText, tipoMov === 'saque' && { color: Colors.despesa }]}>Retirar</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.label}>Valor (R$)</Text>
            <TextInput style={[s.input, s.inputGrande]} value={valorMov} onChangeText={setValorMov} keyboardType="decimal-pad" placeholder="0,00" placeholderTextColor={Colors.textMuted} autoFocus />
            <Text style={s.label}>Descrição (opcional)</Text>
            <TextInput style={s.input} value={descMov} onChangeText={setDescMov} placeholder="Ex: Salário de março" placeholderTextColor={Colors.textMuted} />
            <TouchableOpacity
              style={[s.submitBtn, { backgroundColor: tipoMov === 'deposito' ? Colors.renda : Colors.despesa }]}
              onPress={confirmarMovimento} disabled={movendo}>
              <Text style={[s.submitText, { color: '#FFF' }]}>
                {movendo ? 'Salvando...' : tipoMov === 'deposito' ? 'Confirmar depósito' : 'Confirmar retirada'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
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
  reservaCard: { backgroundColor: Colors.cardBg, borderRadius: BorderRadius.md, marginHorizontal: Spacing.md, marginBottom: 12, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadow.sm },
  reservaHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  reservaIconWrap: { width: 44, height: 44, borderRadius: BorderRadius.md, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  reservaInfo: { flex: 1 },
  reservaNome: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  reservaDesc: { fontSize: FontSize.xs, color: Colors.textMuted, marginTop: 2 },
  reservaAcoes: { flexDirection: 'row', gap: 4 },
  acaoBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  reservaValores: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginBottom: 8 },
  reservaAtual: { fontSize: FontSize.xl, fontWeight: FontWeight.extraBold },
  reservaObjetivo: { fontSize: FontSize.sm, color: Colors.textMuted },
  reservaConcluida: { fontSize: FontSize.xs, marginLeft: 'auto' as any },
  barraFundo: { height: 8, backgroundColor: Colors.border, borderRadius: 4, overflow: 'hidden', marginBottom: 4 },
  barraFill: { height: 8, borderRadius: 4 },
  reservaPerc: { fontSize: FontSize.xs, color: Colors.textMuted, marginBottom: 12 },
  reservaBtns: { flexDirection: 'row', gap: 8 },
  movBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: BorderRadius.md, paddingVertical: 10 },
  movBtnText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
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
  coresRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: Spacing.md },
  corBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  corBtnSel: { borderWidth: 3, borderColor: '#FFF' },
  submitBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 18, alignItems: 'center', ...Shadow.md },
  submitText: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  tipoRow: { flexDirection: 'row', gap: 8, marginBottom: Spacing.md },
  tipoBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface },
  tipoBtnText: { fontSize: FontSize.sm, fontWeight: FontWeight.semiBold, color: Colors.textMuted },
  modalOverlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.background, borderTopLeftRadius: BorderRadius.xl, borderTopRightRadius: BorderRadius.xl, padding: Spacing.md, paddingBottom: 40 },
  modalSheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  modalSheetTitulo: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary, flex: 1 },
});
