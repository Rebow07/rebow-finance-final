// src/components/InsightsIA.tsx

import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert,
} from 'react-native';
import {
  Brain, TrendingUp, TrendingDown, Lightbulb,
  RefreshCw, ChevronDown, ChevronUp, Zap,
} from 'lucide-react-native';
import { Transacao } from '../types';
import {
  analisarGastos, preverFechamento, gerarSugestoes,
  AnaliseGastos, PrevisaoMes, SugestaoEconomia,
} from '../services/ia.service';
import { formatarMoeda } from '../utils';
import { useTheme, Colors, FontSize, FontWeight, BorderRadius, Shadow, Spacing } from '../theme';

interface Props {
  transacoes: Transacao[];
  transacoesAnteriores: Transacao[];
  totalRendas: number;
  mes: number;
  ano: number;
}

type AbaIA = 'analise' | 'previsao' | 'sugestoes';

export default function InsightsIA({
  transacoes, transacoesAnteriores, totalRendas, mes, ano,
}: Props) {
  const { Colors: C } = useTheme();
  const s = makeStyles(C);
  const [expandido, setExpandido] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<AbaIA>('analise');
  const [carregando, setCarregando] = useState(false);

  const [analise, setAnalise] = useState<AnaliseGastos | null>(null);
  const [previsao, setPrevisao] = useState<PrevisaoMes | null>(null);
  const [sugestoes, setSugestoes] = useState<SugestaoEconomia[] | null>(null);

  const temDados = transacoes.filter(t => t.tipo === 'despesa').length >= 2;

  async function carregarAba(aba: AbaIA) {
    setAbaAtiva(aba);
    if (!expandido) setExpandido(true);

    // Não recarrega se já tem dados
    if (aba === 'analise' && analise) return;
    if (aba === 'previsao' && previsao) return;
    if (aba === 'sugestoes' && sugestoes) return;

    if (!temDados) return;

    setCarregando(true);
    try {
      if (aba === 'analise') {
        const data = await analisarGastos(transacoes, transacoesAnteriores, totalRendas, mes, ano);
        setAnalise(data);
      } else if (aba === 'previsao') {
        const data = await preverFechamento(transacoes, transacoesAnteriores, totalRendas, mes, ano);
        setPrevisao(data);
      } else {
        const data = await gerarSugestoes(transacoes, transacoesAnteriores, totalRendas, mes, ano);
        setSugestoes(data);
      }
    } catch (e: any) {
      Alert.alert('Erro na IA', 'Não foi possível conectar. Verifique sua internet.');
    } finally {
      setCarregando(false);
    }
  }

  function recarregar() {
    setAnalise(null);
    setPrevisao(null);
    setSugestoes(null);
    carregarAba(abaAtiva);
  }

  const corStatus = (status?: string) => {
    if (status === 'critico') return Colors.despesa;
    if (status === 'atencao') return '#F39C12';
    return Colors.renda;
  };

  return (
    <View style={s.card}>
      {/* Header do card */}
      <TouchableOpacity
        style={s.header}
        onPress={() => {
          if (!expandido) carregarAba(abaAtiva);
          else setExpandido(false);
        }}
        activeOpacity={0.75}>
        <View style={s.headerLeft}>
          <View style={s.iaIconWrap}>
            <Brain size={16} color={Colors.primaryDark} />
          </View>
          <View>
            <Text style={s.headerTitulo}>Insights com IA</Text>
            <Text style={s.headerSub}>
              {!temDados
                ? 'Adicione mais despesas para ativar'
                : analise
                  ? analise.resumo
                  : 'Toque para analisar seus gastos'}
            </Text>
          </View>
        </View>
        <View style={s.headerRight}>
          {analise && (
            <View style={[s.statusDot, { backgroundColor: corStatus(analise.status) }]} />
          )}
          {expandido
            ? <ChevronUp size={18} color={Colors.textSecondary} />
            : <ChevronDown size={18} color={Colors.textSecondary} />}
        </View>
      </TouchableOpacity>

      {expandido && (
        <>
          {/* Abas */}
          <View style={s.abas}>
            {([
              { key: 'analise',   label: '📊 Análise' },
              { key: 'previsao',  label: '📈 Previsão' },
              { key: 'sugestoes', label: '💡 Economia' },
            ] as { key: AbaIA; label: string }[]).map(aba => (
              <TouchableOpacity
                key={aba.key}
                style={[s.aba, abaAtiva === aba.key && s.abaAtiva]}
                onPress={() => carregarAba(aba.key)}>
                <Text style={[s.abaText, abaAtiva === aba.key && s.abaTextAtiva]}>
                  {aba.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Conteúdo */}
          <View style={s.conteudo}>
            {!temDados ? (
              <View style={s.semDados}>
                <Brain size={32} color={Colors.textMuted} />
                <Text style={s.semDadosText}>
                  Adicione pelo menos 2 despesas para ativar os insights com IA.
                </Text>
              </View>
            ) : carregando ? (
              <View style={s.loading}>
                <ActivityIndicator color={Colors.primary} />
                <Text style={s.loadingText}>Analisando seus dados...</Text>
              </View>
            ) : (
              <>
                {/* ── ANÁLISE ── */}
                {abaAtiva === 'analise' && analise && (
                  <View>
                    {/* Status badge */}
                    <View style={[s.statusBadge, { backgroundColor: `${corStatus(analise.status)}18` }]}>
                      <View style={[s.statusDot, { backgroundColor: corStatus(analise.status) }]} />
                      <Text style={[s.statusText, { color: corStatus(analise.status) }]}>
                        {analise.status === 'ok' ? 'Situação saudável'
                          : analise.status === 'atencao' ? 'Requer atenção'
                          : 'Situação crítica'}
                      </Text>
                    </View>

                    {/* Alerta */}
                    {analise.alerta && (
                      <View style={s.alertaBox}>
                        <Text style={s.alertaText}>⚠️ {analise.alerta}</Text>
                      </View>
                    )}

                    {/* Insights */}
                    {analise.insights.map((insight, i) => (
                      <View key={i} style={s.insightRow}>
                        <View style={s.insightBullet} />
                        <Text style={s.insightText}>{insight}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* ── PREVISÃO ── */}
                {abaAtiva === 'previsao' && previsao && (
                  <View>
                    <View style={s.previsaoDestaque}>
                      <Text style={s.previsaoLabel}>Previsão para dia {previsao.diaFechamento}</Text>
                      <Text style={[s.previsaoValor, { color: Colors.despesa }]}>
                        {formatarMoeda(previsao.valorPrevisto)}
                      </Text>
                      <View style={[s.tendenciaBadge, {
                        backgroundColor: previsao.tendencia === 'acima'
                          ? Colors.despesaLight
                          : Colors.rendaLight,
                      }]}>
                        {previsao.tendencia === 'acima'
                          ? <TrendingUp size={13} color={Colors.despesa} />
                          : <TrendingDown size={13} color={Colors.renda} />}
                        <Text style={[s.tendenciaText, {
                          color: previsao.tendencia === 'acima' ? Colors.despesa : Colors.renda,
                        }]}>
                          {previsao.tendencia === 'acima' ? '+' : ''}
                          {previsao.percentualVariacao.toFixed(1)}% vs mês anterior
                        </Text>
                      </View>
                    </View>
                    <Text style={s.previsaoMensagem}>{previsao.mensagem}</Text>
                  </View>
                )}

                {/* ── SUGESTÕES ── */}
                {abaAtiva === 'sugestoes' && sugestoes && (
                  <View>
                    {sugestoes.map((sug, i) => (
                      <View key={i} style={[s.sugestaoCard, {
                        borderLeftColor:
                          sug.prioridade === 'alta' ? Colors.despesa
                          : sug.prioridade === 'media' ? '#F39C12'
                          : Colors.renda,
                      }]}>
                        <View style={s.sugestaoHeader}>
                          <Lightbulb size={14} color={
                            sug.prioridade === 'alta' ? Colors.despesa
                            : sug.prioridade === 'media' ? '#F39C12'
                            : Colors.renda
                          } />
                          <Text style={s.sugestaoTitulo}>{sug.titulo}</Text>
                          <Text style={s.sugestaoEconomia}>
                            -{formatarMoeda(sug.economiaEstimada)}/mês
                          </Text>
                        </View>
                        <Text style={s.sugestaoDesc}>{sug.descricao}</Text>
                      </View>
                    ))}
                    <Text style={s.economiaTotal}>
                      Economia potencial total:{' '}
                      <Text style={{ color: Colors.renda, fontWeight: FontWeight.bold }}>
                        {formatarMoeda(sugestoes.reduce((a, s) => a + s.economiaEstimada, 0))}/mês
                      </Text>
                    </Text>
                  </View>
                )}
              </>
            )}
          </View>

          {/* Rodapé com botão recarregar */}
          {temDados && !carregando && (
            <TouchableOpacity style={s.recarregarBtn} onPress={recarregar}>
              <RefreshCw size={12} color={Colors.textMuted} />
              <Text style={s.recarregarText}>Atualizar análise</Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}

function makeStyles(C: typeof Colors) {
  return StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: BorderRadius.lg,
    marginHorizontal: Spacing.md,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.primary,
    ...Shadow.sm,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', padding: Spacing.md,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iaIconWrap: {
    width: 34, height: 34, borderRadius: BorderRadius.md,
    backgroundColor: C.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitulo: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: C.textPrimary },
  headerSub: { fontSize: FontSize.xs, color: C.textSecondary, marginTop: 1, maxWidth: 220 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  // Abas
  abas: {
    flexDirection: 'row', borderTopWidth: 1,
    borderTopColor: C.border, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  aba: {
    flex: 1, paddingVertical: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  abaAtiva: { backgroundColor: C.primaryLight, borderBottomWidth: 2, borderBottomColor: C.primaryDark },
  abaText: { fontSize: FontSize.xs, color: C.textMuted, fontWeight: FontWeight.medium },
  abaTextAtiva: { color: C.primaryDark, fontWeight: FontWeight.bold },
  // Conteúdo
  conteudo: { padding: Spacing.md },
  loading: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  loadingText: { fontSize: FontSize.sm, color: C.textSecondary },
  semDados: { alignItems: 'center', paddingVertical: 20, gap: 10 },
  semDadosText: {
    fontSize: FontSize.sm, color: C.textMuted,
    textAlign: 'center', lineHeight: 20,
  },
  // Análise
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: BorderRadius.full, marginBottom: 10, alignSelf: 'flex-start',
  },
  statusText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  alertaBox: {
    backgroundColor: `${C.despesa}12`, borderRadius: BorderRadius.md,
    padding: 10, marginBottom: 10,
  },
  alertaText: { fontSize: FontSize.xs, color: C.despesa, lineHeight: 18 },
  insightRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  insightBullet: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: C.primary, marginTop: 6,
  },
  insightText: { flex: 1, fontSize: FontSize.sm, color: C.textPrimary, lineHeight: 20 },
  // Previsão
  previsaoDestaque: { alignItems: 'center', paddingVertical: 8, marginBottom: 10 },
  previsaoLabel: { fontSize: FontSize.xs, color: C.textMuted, marginBottom: 4 },
  previsaoValor: { fontSize: FontSize.xxxl ?? 28, fontWeight: FontWeight.extraBold, marginBottom: 8 },
  tendenciaBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: BorderRadius.full,
  },
  tendenciaText: { fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  previsaoMensagem: {
    fontSize: FontSize.sm, color: C.textSecondary,
    textAlign: 'center', lineHeight: 20,
  },
  // Sugestões
  sugestaoCard: {
    borderLeftWidth: 3, backgroundColor: C.cardBg,
    borderRadius: BorderRadius.md, padding: 10, marginBottom: 8,
  },
  sugestaoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  sugestaoTitulo: {
    flex: 1, fontSize: FontSize.sm,
    fontWeight: FontWeight.bold, color: C.textPrimary,
  },
  sugestaoEconomia: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: C.renda },
  sugestaoDesc: { fontSize: FontSize.xs, color: C.textSecondary, lineHeight: 18 },
  economiaTotal: {
    fontSize: FontSize.sm, color: C.textSecondary,
    textAlign: 'center', marginTop: 8,
  },
  // Rodapé
  recarregarBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 4, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: C.border,
  },
  recarregarText: { fontSize: 11, color: C.textMuted },
  });
}
