// src/screens/ConfiguracoesScreen.tsx

import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ScrollView, Switch, Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Mail, DollarSign, Users, Info, Bell,
  BellOff, Check, LogOut, Copy, User, Edit2,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { useCartoes } from '../hooks/useCartoes';
import { formatarMoeda } from '../utils';
import { supabase } from '../supabase/client';
import { notificacoesService } from '../services/notificacoes.service';
import { useTheme, Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';
import { APP_CONFIG } from '../constants';

// ── Gera cor do avatar baseada no nome ──────
function getAvatarCor(nome: string): string {
  const cores = ['#8E44AD', '#2980B9', '#27AE60', '#E67E22', '#E74C3C', '#16A085'];
  let hash = 0;
  for (let i = 0; i < nome.length; i++) hash = nome.charCodeAt(i) + ((hash << 5) - hash);
  return cores[Math.abs(hash) % cores.length];
}

export default function ConfiguracoesScreen() {
  const { Colors, isDark, toggleTheme } = useTheme();
  const s = makeStyles(Colors);
  const {
    grupo, grupoId, orcamentoMensal, setOrcamentoMensal,
    usuario, sair,
    nomeUsuario, setNomeUsuario,
    membros,
  } = useApp();
  const { cartoes } = useCartoes(grupoId);

  const [orcamento, setOrcamento] = useState(String(orcamentoMensal));
  const [email, setEmail] = useState(grupo?.email_relatorio ?? '');
  const [salvandoOrc, setSalvandoOrc] = useState(false);
  const [salvandoEmail, setSalvandoEmail] = useState(false);

  // Nome do perfil
  const [nome, setNome] = useState(nomeUsuario);
  const [editandoNome, setEditandoNome] = useState(false);
  const [salvandoNome, setSalvandoNome] = useState(false);

  useEffect(() => { setNome(nomeUsuario); }, [nomeUsuario]);

  // Notificações
  const [notifAtivas, setNotifAtivas] = useState(false);
  const [agendando, setAgendando] = useState(false);
  const [qtdAgendadas, setQtdAgendadas] = useState(0);

  useEffect(() => { verificarNotificacoes(); }, []);

  async function verificarNotificacoes() {
    try {
      const tem = await notificacoesService.temPermissao();
      setNotifAtivas(tem);
      if (tem) {
        const agendadas = await notificacoesService.listarAgendadas();
        setQtdAgendadas(agendadas.length);
      }
    } catch { }
  }

  // ── Salvar nome do perfil ───────────────────
  async function salvarNome() {
    if (!nome.trim()) return Alert.alert('Atenção', 'Informe seu nome.');
    setSalvandoNome(true);
    try {
      await setNomeUsuario(nome.trim());
      setEditandoNome(false);
      Alert.alert('✅ Salvo', 'Seu nome foi atualizado!');
    } catch (e: any) {
      Alert.alert('Erro', e.message ?? 'Não foi possível salvar.');
    } finally {
      setSalvandoNome(false);
    }
  }

  // ── Notificações ────────────────────────────
  async function toggleNotificacoes(ativar: boolean) {
    if (!ativar) {
      Alert.alert(
        'Desativar notificações?',
        'Você não receberá mais lembretes de vencimento de cartão.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Desativar', style: 'destructive',
            onPress: async () => {
              await notificacoesService.cancelarTodas();
              setNotifAtivas(false);
              setQtdAgendadas(0);
            },
          },
        ]
      );
      return;
    }
    setAgendando(true);
    try {
      const temPermissao = await notificacoesService.solicitarPermissao();
      if (!temPermissao) return;
      await notificacoesService.agendarParaTodos(cartoes);
      setNotifAtivas(true);
      const agendadas = await notificacoesService.listarAgendadas();
      setQtdAgendadas(agendadas.length);
      Alert.alert('✅ Notificações ativadas!',
        `${agendadas.length} lembrete(s) agendado(s) para ${cartoes.length} cartão(ões).`);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setAgendando(false);
    }
  }

  async function reagendarTodas() {
    setAgendando(true);
    try {
      await notificacoesService.agendarParaTodos(cartoes);
      const agendadas = await notificacoesService.listarAgendadas();
      setQtdAgendadas(agendadas.length);
      Alert.alert('✅ Refeito!', `${agendadas.length} notificação(ões) reagendada(s).`);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setAgendando(false);
    }
  }

  // ── Orçamento / Email ───────────────────────
  async function salvarOrcamento() {
    const val = parseFloat(orcamento.replace(',', '.'));
    if (!val || val <= 0) return Alert.alert('Valor inválido', 'Digite um valor maior que zero.');
    setSalvandoOrc(true);
    await setOrcamentoMensal(val);
    setSalvandoOrc(false);
    Alert.alert('✅ Salvo', 'Orçamento mensal atualizado!');
  }

  async function salvarEmail() {
    if (!email.trim() || !email.includes('@'))
      return Alert.alert('Email inválido', 'Digite um email válido.');
    setSalvandoEmail(true);
    try {
      const { error } = await supabase
        .from('grupos')
        .update({ email_relatorio: email.trim() })
        .eq('id', grupoId);
      if (error) throw error;
      Alert.alert('✅ Salvo', 'Email para relatório salvo!');
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setSalvandoEmail(false);
    }
  }

  // ── Código de convite ───────────────────────
  function copiarCodigo() {
    const codigo = grupo?.codigo_convite ?? '';
    if (!codigo) {
      Alert.alert('Atenção', 'Código não disponível. Verifique a coluna codigo_convite no Supabase.');
      return;
    }
    Clipboard.setString(codigo);
    Alert.alert('✅ Copiado!',
      `Código "${codigo}" copiado!\n\nCompartilhe com sua família para entrar no grupo.`);
  }

  function confirmarSair() {
    Alert.alert('Sair da conta', 'Deseja sair da sua conta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: sair },
    ]);
  }

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.titulo}>Configurações</Text>

        {/* ── MEU PERFIL ── */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <User size={18} color={Colors.textSecondary} />
            <Text style={s.cardTitulo}>Meu perfil</Text>
          </View>

          <View style={s.perfilRow}>
            {/* Avatar com inicial */}
            <View style={[s.avatar, { backgroundColor: getAvatarCor(nomeUsuario || 'U') }]}>
              <Text style={s.avatarLetra}>
                {(nomeUsuario || usuario?.email || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              {editandoNome ? (
                <View style={s.editNomeRow}>
                  <TextInput
                    style={[s.input, { flex: 1, marginBottom: 0, paddingVertical: 10 }]}
                    value={nome}
                    onChangeText={setNome}
                    placeholder="Seu nome"
                    placeholderTextColor={Colors.textMuted}
                    autoFocus
                  />
                  <TouchableOpacity
                    style={s.salvarNomeBtn}
                    onPress={salvarNome}
                    disabled={salvandoNome}>
                    <Check size={16} color="#FFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.salvarNomeBtn, { backgroundColor: Colors.border }]}
                    onPress={() => { setEditandoNome(false); setNome(nomeUsuario); }}>
                    <Text style={{ color: Colors.textSecondary, fontSize: FontSize.xs }}>✕</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={s.nomeRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.perfilNome}>{nomeUsuario || 'Sem nome'}</Text>
                    <Text style={s.perfilEmail}>{usuario?.email}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setEditandoNome(true)}
                    style={s.editNomeIconBtn}>
                    <Edit2 size={16} color={Colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* ── GRUPO + CÓDIGO DE CONVITE + MEMBROS ── */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Users size={18} color={Colors.textSecondary} />
            <Text style={s.cardTitulo}>Meu Grupo Familiar</Text>
          </View>

          <Text style={s.grupoNome}>{grupo?.nome ?? 'Carregando...'}</Text>

          {/* Código de convite */}
          <View style={s.codigoContainer}>
            <Text style={s.labelCodigo}>CÓDIGO DE CONVITE</Text>
            <TouchableOpacity style={s.codigoBadge} onPress={copiarCodigo} activeOpacity={0.75}>
              <Text style={s.codigoTexto}>
                {grupo?.codigo_convite ?? '------'}
              </Text>
              <Copy size={16} color={Colors.primaryDark} />
            </TouchableOpacity>
            <Text style={s.ajudaCodigo}>
              Toque para copiar · Compartilhe com sua família para entrar no grupo
            </Text>
          </View>

          {/* Lista de membros */}
          {membros.length > 0 && (
            <View style={s.membrosContainer}>
              <Text style={s.membrosLabel}>
                {membros.length} membro(s) no grupo
              </Text>
              {membros.map(m => (
                <View key={m.user_id} style={s.membroRow}>
                  <View style={[s.membroAvatar, { backgroundColor: getAvatarCor(m.nome) }]}>
                    <Text style={s.membroAvatarLetra}>
                      {m.nome.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.membroNome}>
                      {m.nome}
                      {m.user_id === usuario?.id ? ' (você)' : ''}
                    </Text>
                    <Text style={s.membroEmail}>{m.email}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {usuario?.email && (
            <Text style={s.emailLogado}>Logado como: {usuario.email}</Text>
          )}
        </View>

        {/* ── Notificações ── */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            {notifAtivas
              ? <Bell size={18} color={Colors.primaryDark} />
              : <BellOff size={18} color={Colors.textSecondary} />}
            <Text style={s.cardTitulo}>Notificações de vencimento</Text>
          </View>
          <Text style={s.cardSub}>
            Receba lembretes 3 dias antes e no dia do vencimento de cada cartão.
          </Text>

          {cartoes.length === 0 ? (
            <View style={s.semCartaoAviso}>
              <Text style={s.semCartaoTexto}>
                Cadastre um cartão primeiro para ativar os lembretes.
              </Text>
            </View>
          ) : (
            <>
              <View style={s.notifToggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.notifToggleLabel}>
                    {notifAtivas ? '🔔 Ativas' : '🔕 Desativadas'}
                  </Text>
                  {notifAtivas && qtdAgendadas > 0 && (
                    <Text style={s.notifQtd}>{qtdAgendadas} lembrete(s) agendado(s)</Text>
                  )}
                </View>
                <Switch
                  value={notifAtivas}
                  onValueChange={toggleNotificacoes}
                  disabled={agendando || cartoes.length === 0}
                  trackColor={{ false: Colors.border, true: Colors.primary }}
                  thumbColor={notifAtivas ? Colors.primaryDark : '#FFF'}
                />
              </View>

              {notifAtivas && (
                <View style={s.cartoesNotifList}>
                  {cartoes.map(c => (
                    <View key={c.id} style={s.cartaoNotifRow}>
                      <View style={[s.cartaoNotifDot, { backgroundColor: c.cor }]} />
                      <Text style={s.cartaoNotifNome}>{c.nome}</Text>
                      <Text style={s.cartaoNotifDia}>
                        Vence dia {c.vencimento} — lembrete 3 dias antes
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {notifAtivas && (
                <TouchableOpacity
                  style={s.reagendarBtn}
                  onPress={reagendarTodas}
                  disabled={agendando}>
                  <Check size={16} color={Colors.primaryDark} />
                  <Text style={s.reagendarText}>
                    {agendando ? 'Agendando...' : 'Reagendar todas'}
                  </Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>

        {/* ── Orçamento ── */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <DollarSign size={18} color={Colors.textSecondary} />
            <Text style={s.cardTitulo}>Orçamento Mensal</Text>
          </View>
          <Text style={s.cardSub}>
            Define o limite de gastos do mês. Usado no indicador circular da dashboard.
          </Text>
          <Text style={s.orcamentoAtual}>{formatarMoeda(orcamentoMensal)}</Text>
          <TextInput
            style={s.input}
            value={orcamento}
            onChangeText={setOrcamento}
            keyboardType="decimal-pad"
            placeholder="Ex: 3000,00"
            placeholderTextColor={Colors.textMuted}
          />
          <TouchableOpacity style={s.btn} onPress={salvarOrcamento} disabled={salvandoOrc}>
            <Text style={s.btnText}>
              {salvandoOrc ? 'Salvando...' : 'Salvar Orçamento'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Email ── */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Mail size={18} color={Colors.textSecondary} />
            <Text style={s.cardTitulo}>Email para Relatório</Text>
          </View>
          <Text style={s.cardSub}>
            Futuramente você receberá um relatório mensal completo neste email.
          </Text>
          <TextInput
            style={s.input}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="seu@email.com"
            placeholderTextColor={Colors.textMuted}
          />
          <TouchableOpacity
            style={[s.btn, { backgroundColor: Colors.textPrimary }]}
            onPress={salvarEmail}
            disabled={salvandoEmail}>
            <Mail size={16} color="#FFF" />
            <Text style={[s.btnText, { color: '#FFF' }]}>
              {salvandoEmail ? 'Salvando...' : 'Salvar Email'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Sobre ── */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Info size={18} color={Colors.textSecondary} />
            <Text style={s.cardTitulo}>Sobre o App</Text>
          </View>
          <Text style={s.cardSub}>Rebow Finance v{APP_CONFIG.APP_VERSION}</Text>
          <Text style={s.cardSub}>Controle financeiro familiar em tempo real.</Text>
        </View>

        {/* ── Aparência ── */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Info size={18} color={Colors.textSecondary} />
            <Text style={s.cardTitulo}>Aparência</Text>
          </View>
          <View style={s.notifToggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.notifToggleLabel}>
                {isDark ? '🌙 Tema escuro' : '☀️ Tema claro'}
              </Text>
              <Text style={[s.cardSub, { marginBottom: 0 }]}>
                {isDark ? 'Interface com fundo escuro' : 'Interface com fundo claro'}
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={isDark ? Colors.primaryDark : '#FFF'}
            />
          </View>
        </View>

        {/* ── Sair ── */}
        <View style={s.card}>
          <TouchableOpacity
            style={[s.btn, { backgroundColor: Colors.despesa }]}
            onPress={confirmarSair}>
            <LogOut size={18} color="#FFF" />
            <Text style={[s.btnText, { color: '#FFF' }]}>Sair da conta</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(C: typeof Colors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.background },
  content: { padding: Spacing.md, paddingBottom: 40 },
  titulo: {
    fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold,
    color: C.textPrimary, marginBottom: Spacing.lg,
  },
  card: {
    backgroundColor: C.cardBg, borderRadius: BorderRadius.lg,
    padding: Spacing.md, marginBottom: Spacing.md,
    borderWidth: 1, borderColor: C.border, ...Shadow.sm,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cardTitulo: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: C.textPrimary },
  cardSub: { fontSize: FontSize.sm, color: C.textSecondary, marginBottom: 8, lineHeight: 20 },
  // Perfil
  perfilRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52, height: 52, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarLetra: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: '#FFF' },
  nomeRow: { flexDirection: 'row', alignItems: 'center' },
  perfilNome: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: C.textPrimary },
  perfilEmail: { fontSize: FontSize.xs, color: C.textMuted, marginTop: 2 },
  editNomeIconBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  editNomeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  salvarNomeBtn: {
    width: 36, height: 46, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.renda, borderRadius: BorderRadius.md,
  },
  // Grupo
  grupoNome: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: C.textPrimary },
  emailLogado: {
    fontSize: FontSize.xs, color: C.textMuted,
    marginTop: 12, fontStyle: 'italic',
  },
  // Código de convite
  codigoContainer: {
    marginTop: 14, padding: 14,
    backgroundColor: C.surface, borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.primary,
    alignItems: 'center',
  },
  labelCodigo: {
    fontSize: 10, color: C.textSecondary,
    fontWeight: FontWeight.bold, marginBottom: 8, letterSpacing: 2,
  },
  codigoBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.primaryLight,
    paddingHorizontal: 24, paddingVertical: 10,
    borderRadius: BorderRadius.md,
  },
  codigoTexto: {
    fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold,
    color: C.primaryDark, letterSpacing: 4,
  },
  ajudaCodigo: {
    fontSize: FontSize.xs, color: C.textMuted,
    marginTop: 8, textAlign: 'center', lineHeight: 16,
  },
  // Membros
  membrosContainer: { marginTop: 14 },
  membrosLabel: {
    fontSize: FontSize.xs, fontWeight: FontWeight.semiBold,
    color: C.textSecondary, marginBottom: 8,
  },
  membroRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.border,
  },
  membroAvatar: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  membroAvatarLetra: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: '#FFF' },
  membroNome: { fontSize: FontSize.sm, fontWeight: FontWeight.semiBold, color: C.textPrimary },
  membroEmail: { fontSize: FontSize.xs, color: C.textMuted, marginTop: 1 },
  // Notificações
  notifToggleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: C.surface, borderRadius: BorderRadius.md,
    padding: Spacing.md, borderWidth: 1, borderColor: C.border, marginBottom: 10,
  },
  notifToggleLabel: { fontSize: FontSize.md, fontWeight: FontWeight.semiBold, color: C.textPrimary },
  notifQtd: { fontSize: FontSize.xs, color: C.textMuted, marginTop: 2 },
  cartoesNotifList: {
    borderRadius: BorderRadius.md, overflow: 'hidden',
    borderWidth: 1, borderColor: C.border, marginBottom: 10,
  },
  cartaoNotifRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 10, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  cartaoNotifDot: { width: 10, height: 10, borderRadius: 5 },
  cartaoNotifNome: {
    fontSize: FontSize.sm, fontWeight: FontWeight.semiBold,
    color: C.textPrimary, width: 100,
  },
  cartaoNotifDia: { flex: 1, fontSize: FontSize.xs, color: C.textMuted },
  reagendarBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1.5, borderColor: C.primaryDark,
    borderRadius: BorderRadius.md, paddingVertical: 10,
  },
  reagendarText: { fontSize: FontSize.sm, fontWeight: FontWeight.semiBold, color: C.primaryDark },
  semCartaoAviso: {
    backgroundColor: C.surface, borderRadius: BorderRadius.md,
    padding: Spacing.md, borderWidth: 1, borderColor: C.border,
  },
  semCartaoTexto: { fontSize: FontSize.sm, color: C.textMuted, textAlign: 'center' },
  // Orçamento
  orcamentoAtual: {
    fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold,
    color: C.primary, marginBottom: 12,
  },
  input: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md, paddingVertical: 14, fontSize: FontSize.md,
    color: C.textPrimary, backgroundColor: C.surface, marginBottom: 12,
  },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.primary, borderRadius: BorderRadius.md,
    paddingVertical: 14, ...Shadow.sm,
  },
  btnText: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: C.textPrimary },
  });
}
