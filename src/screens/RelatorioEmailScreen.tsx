// src/screens/RelatorioEmailScreen.tsx
// Gera e envia relatório PDF mensal por email via Supabase Edge Function

import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X, Mail, FileText, Check, Calendar } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { useTransacoes } from '../hooks/useTransacoes';
import { useRendas } from '../hooks/useRendas';
import { formatarMoeda } from '../utils';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';
import { MESES } from '../constants';

export default function RelatorioEmailScreen() {
  const nav = useNavigation();
  const { grupoId, grupo, mesSelecionado, anoSelecionado, totalRendas: _r } = useApp();
  const { transacoes } = useTransacoes({ grupoId, mes: mesSelecionado, ano: anoSelecionado });
  const { totalRendas } = useRendas(grupoId);

  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const despesas = transacoes.filter(t => t.tipo === 'despesa');
  const totalDespesas = despesas.reduce((a, t) => a + t.valor, 0);
  const saldo = totalRendas - totalDespesas;

  // Agrupa por categoria
  const porCat: Record<string, number> = {};
  despesas.forEach(t => { porCat[t.categoria] = (porCat[t.categoria] ?? 0) + t.valor; });
  const top5 = Object.entries(porCat).sort(([,a],[,b]) => b - a).slice(0, 5);

  async function enviarRelatorio() {
    if (!grupo?.email_relatorio) {
      Alert.alert(
        'Email não configurado',
        'Configure o email para relatório em Configurações antes de enviar.',
        [{ text: 'OK' }]
      );
      return;
    }

    setEnviando(true);
    try {
      // Chama a Edge Function de envio de relatório
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/enviar-relatorio`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grupo_id: grupoId,
            mes: mesSelecionado,
            ano: anoSelecionado,
            email: grupo.email_relatorio,
            dados: {
              totalDespesas,
              totalRendas,
              saldo,
              despesas: despesas.length,
              top5,
            },
          }),
        }
      );

      if (response.ok) {
        setEnviado(true);
        Alert.alert('✅ Enviado!', `Relatório enviado para ${grupo.email_relatorio}`);
      } else {
        throw new Error('Erro ao enviar. Verifique se a Edge Function está configurada.');
      }
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => nav.goBack()} style={s.iconBtn}>
          <X size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Relatório Mensal</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Período */}
        <View style={s.periodoCard}>
          <Calendar size={16} color={Colors.primaryDark} />
          <Text style={s.periodoTexto}>
            {MESES[mesSelecionado - 1]} de {anoSelecionado}
          </Text>
        </View>

        {/* Preview do relatório */}
        <View style={s.previewCard}>
          <Text style={s.previewTitulo}>📊 Preview do relatório</Text>

          <View style={s.resumoRow}>
            <Text style={s.resumoLabel}>Receitas</Text>
            <Text style={[s.resumoValor, { color: Colors.renda }]}>+{formatarMoeda(totalRendas)}</Text>
          </View>
          <View style={s.divider} />
          <View style={s.resumoRow}>
            <Text style={s.resumoLabel}>Despesas</Text>
            <Text style={[s.resumoValor, { color: Colors.despesa }]}>-{formatarMoeda(totalDespesas)}</Text>
          </View>
          <View style={s.divider} />
          <View style={s.resumoRow}>
            <Text style={[s.resumoLabel, { fontWeight: FontWeight.bold }]}>Saldo</Text>
            <Text style={[s.resumoValor, { color: saldo >= 0 ? Colors.renda : Colors.despesa, fontWeight: FontWeight.bold }]}>
              {formatarMoeda(saldo)}
            </Text>
          </View>

          {top5.length > 0 && (
            <>
              <Text style={s.top5Titulo}>Top categorias</Text>
              {top5.map(([cat, val]) => (
                <View key={cat} style={s.top5Row}>
                  <Text style={s.top5Cat}>{cat}</Text>
                  <Text style={s.top5Val}>{formatarMoeda(val)}</Text>
                </View>
              ))}
            </>
          )}
        </View>

        {/* Email destino */}
        <View style={s.emailCard}>
          <Mail size={16} color={Colors.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={s.emailLabel}>Enviar para</Text>
            <Text style={s.emailValor}>
              {grupo?.email_relatorio || 'Não configurado — vá em Configurações'}
            </Text>
          </View>
        </View>

        {/* Botão enviar */}
        <TouchableOpacity
          style={[s.enviarBtn, (!grupo?.email_relatorio || enviado) && { opacity: 0.6 }]}
          onPress={enviarRelatorio}
          disabled={enviando || !grupo?.email_relatorio || enviado}>
          {enviando
            ? <ActivityIndicator color={Colors.textPrimary} />
            : enviado
              ? <><Check size={18} color={Colors.textPrimary} /><Text style={s.enviarBtnText}>Relatório enviado!</Text></>
              : <><Mail size={18} color={Colors.textPrimary} /><Text style={s.enviarBtnText}>Enviar relatório por email</Text></>}
        </TouchableOpacity>

        <View style={s.infoBox}>
          <Text style={s.infoText}>
            ℹ️ O relatório completo é gerado via Supabase Edge Function. Para ativar o envio automático todo dia 1, deploy a função `enviar-relatorio` e configure o cron job.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  content: { padding: Spacing.md, paddingBottom: 40 },
  periodoCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primaryLight, borderRadius: BorderRadius.md, padding: 12, marginBottom: Spacing.md },
  periodoTexto: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.primaryDark },
  previewCard: { backgroundColor: Colors.surface, borderRadius: BorderRadius.lg, padding: Spacing.md, marginBottom: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  previewTitulo: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginBottom: 12 },
  resumoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  resumoLabel: { fontSize: FontSize.sm, color: Colors.textSecondary },
  resumoValor: { fontSize: FontSize.md, fontWeight: FontWeight.semiBold, color: Colors.textPrimary },
  divider: { height: 1, backgroundColor: Colors.border },
  top5Titulo: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginTop: 12, marginBottom: 8 },
  top5Row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  top5Cat: { fontSize: FontSize.xs, color: Colors.textSecondary, textTransform: 'capitalize' },
  top5Val: { fontSize: FontSize.xs, fontWeight: FontWeight.semiBold, color: Colors.textPrimary },
  emailCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  emailLabel: { fontSize: FontSize.xs, color: Colors.textMuted, marginBottom: 2 },
  emailValor: { fontSize: FontSize.sm, color: Colors.textPrimary, fontWeight: FontWeight.semiBold },
  enviarBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 18, marginBottom: Spacing.md, ...Shadow.md },
  enviarBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  infoBox: { backgroundColor: Colors.surface, borderRadius: BorderRadius.md, padding: 12, borderWidth: 1, borderColor: Colors.border },
  infoText: { fontSize: FontSize.xs, color: Colors.textMuted, lineHeight: 18 },
});
