// src/components/GraficoSaldo.tsx

import React, { useMemo } from 'react';
import {
  View, Text, StyleSheet, Dimensions,
} from 'react-native';
import Svg, { Path, Line, Circle, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { Colors, FontSize, FontWeight, BorderRadius, Shadow, Spacing } from '../theme';
import { Transacao } from '../types';
import { formatarMoeda } from '../utils';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRAFICO_WIDTH = SCREEN_WIDTH - Spacing.md * 2 - 32; // padding do card
const GRAFICO_HEIGHT = 140;
const PAD_LEFT = 8;
const PAD_RIGHT = 8;
const PAD_TOP = 16;
const PAD_BOTTOM = 24;

interface Props {
  transacoes: Transacao[];
  totalRendas: number;
  mes: number;
  ano: number;
}

interface PontoDia {
  dia: number;
  saldo: number;
  despesas: number;
  rendas: number;
  label: string;
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function calcularPontosDiarios(
  transacoes: Transacao[],
  totalRendas: number,
  mes: number,
  ano: number,
): PontoDia[] {
  const hoje = new Date();
  const totalDias = new Date(ano, mes, 0).getDate();
  const diaAtual = hoje.getMonth() + 1 === mes && hoje.getFullYear() === ano
    ? hoje.getDate()
    : totalDias;

  // Agrupa transações por dia
  const porDia: Record<number, { despesas: number; rendas: number }> = {};
  for (let d = 1; d <= totalDias; d++) {
    porDia[d] = { despesas: 0, rendas: 0 };
  }

  for (const t of transacoes) {
    const dia = parseInt(t.data.split('-')[2]);
    if (dia >= 1 && dia <= totalDias) {
      if (t.tipo === 'despesa') porDia[dia].despesas += t.valor;
      else porDia[dia].rendas += t.valor;
    }
  }

  // Distribui a renda fixa no dia 1 (simplificação útil)
  porDia[1].rendas += totalRendas;

  // Calcula saldo acumulado dia a dia
  const pontos: PontoDia[] = [];
  let saldoAcumulado = 0;

  for (let d = 1; d <= diaAtual; d++) {
    saldoAcumulado += porDia[d].rendas - porDia[d].despesas;
    pontos.push({
      dia: d,
      saldo: saldoAcumulado,
      despesas: porDia[d].despesas,
      rendas: porDia[d].rendas,
      label: `${d}`,
    });
  }

  return pontos;
}

function buildLinePath(pontos: PontoDia[], minVal: number, maxVal: number): string {
  if (pontos.length === 0) return '';
  const range = maxVal - minVal || 1;
  const w = GRAFICO_WIDTH - PAD_LEFT - PAD_RIGHT;
  const h = GRAFICO_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const coords = pontos.map((p, i) => {
    const x = PAD_LEFT + (i / Math.max(pontos.length - 1, 1)) * w;
    const y = PAD_TOP + h - ((p.saldo - minVal) / range) * h;
    return { x, y };
  });

  return coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
}

function buildAreaPath(pontos: PontoDia[], minVal: number, maxVal: number): string {
  if (pontos.length === 0) return '';
  const range = maxVal - minVal || 1;
  const w = GRAFICO_WIDTH - PAD_LEFT - PAD_RIGHT;
  const h = GRAFICO_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const baseY = PAD_TOP + h;

  const coords = pontos.map((p, i) => {
    const x = PAD_LEFT + (i / Math.max(pontos.length - 1, 1)) * w;
    const y = PAD_TOP + h - ((p.saldo - minVal) / range) * h;
    return { x, y };
  });

  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const lastX = coords[coords.length - 1].x.toFixed(1);
  const firstX = coords[0].x.toFixed(1);

  return `${line} L ${lastX} ${baseY.toFixed(1)} L ${firstX} ${baseY.toFixed(1)} Z`;
}

function getYForDia(idx: number, total: number, pontos: PontoDia[], minVal: number, maxVal: number): number {
  const range = maxVal - minVal || 1;
  const h = GRAFICO_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const p = pontos[idx];
  return PAD_TOP + h - ((p.saldo - minVal) / range) * h;
}

function getXForIdx(idx: number, total: number): number {
  const w = GRAFICO_WIDTH - PAD_LEFT - PAD_RIGHT;
  return PAD_LEFT + (idx / Math.max(total - 1, 1)) * w;
}

// ─────────────────────────────────────────────
// COMPONENTE
// ─────────────────────────────────────────────
export default function GraficoSaldo({ transacoes, totalRendas, mes, ano }: Props) {
  const pontos = useMemo(
    () => calcularPontosDiarios(transacoes, totalRendas, mes, ano),
    [transacoes, totalRendas, mes, ano],
  );

  if (pontos.length < 2) {
    return (
      <View style={s.card}>
        <Text style={s.titulo}>📈 Evolução do saldo</Text>
        <View style={s.vazio}>
          <Text style={s.vazioTexto}>Sem dados suficientes para o gráfico</Text>
        </View>
      </View>
    );
  }

  const valores = pontos.map(p => p.saldo);
  const minVal = Math.min(...valores);
  const maxVal = Math.max(...valores);
  const saldoAtual = pontos[pontos.length - 1].saldo;
  const saldoInicial = pontos[0].saldo;
  const variacao = saldoAtual - saldoInicial;
  const positivo = saldoAtual >= 0;

  const linhaPath = buildLinePath(pontos, minVal, maxVal);
  const areaPath = buildAreaPath(pontos, minVal, maxVal);
  const corLinha = positivo ? Colors.renda : Colors.despesa;
  const gradientId = positivo ? 'gradPos' : 'gradNeg';

  // Ponto atual (último)
  const idxAtual = pontos.length - 1;
  const xAtual = getXForIdx(idxAtual, pontos.length);
  const yAtual = getYForDia(idxAtual, pontos.length, pontos, minVal, maxVal);

  // Linha zero (se aplicável)
  const range = maxVal - minVal || 1;
  const h = GRAFICO_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const yZero = minVal < 0 && maxVal > 0
    ? PAD_TOP + h - ((0 - minVal) / range) * h
    : null;

  // Labels de dias (mostra só alguns para não poluir)
  const diasLabel = pontos.filter((_, i) =>
    i === 0 ||
    i === pontos.length - 1 ||
    (pontos.length > 10 && i % Math.floor(pontos.length / 4) === 0)
  );

  return (
    <View style={s.card}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.titulo}>📈 Evolução do saldo</Text>
        <View style={s.variacaoWrap}>
          <Text style={[s.variacaoTexto, { color: variacao >= 0 ? Colors.renda : Colors.despesa }]}>
            {variacao >= 0 ? '+' : ''}{formatarMoeda(variacao)}
          </Text>
          <Text style={s.variacaoLabel}>no mês</Text>
        </View>
      </View>

      {/* Saldo atual */}
      <Text style={[s.saldoAtual, { color: positivo ? Colors.renda : Colors.despesa }]}>
        {formatarMoeda(saldoAtual)}
      </Text>
      <Text style={s.saldoLabel}>saldo acumulado até hoje</Text>

      {/* Gráfico SVG */}
      <View style={s.graficoWrap}>
        <Svg width={GRAFICO_WIDTH} height={GRAFICO_HEIGHT}>
          <Defs>
            <LinearGradient id="gradPos" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={Colors.renda} stopOpacity="0.3" />
              <Stop offset="100%" stopColor={Colors.renda} stopOpacity="0.02" />
            </LinearGradient>
            <LinearGradient id="gradNeg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={Colors.despesa} stopOpacity="0.3" />
              <Stop offset="100%" stopColor={Colors.despesa} stopOpacity="0.02" />
            </LinearGradient>
          </Defs>

          {/* Linhas de grade horizontais */}
          {[0.25, 0.5, 0.75].map((frac, i) => {
            const y = PAD_TOP + frac * h;
            return (
              <Line
                key={i}
                x1={PAD_LEFT}
                y1={y}
                x2={GRAFICO_WIDTH - PAD_RIGHT}
                y2={y}
                stroke={Colors.border}
                strokeWidth="0.5"
                strokeDasharray="4 4"
              />
            );
          })}

          {/* Linha zero (quando há valores negativos) */}
          {yZero !== null && (
            <Line
              x1={PAD_LEFT}
              y1={yZero}
              x2={GRAFICO_WIDTH - PAD_RIGHT}
              y2={yZero}
              stroke={Colors.textMuted}
              strokeWidth="1"
              strokeDasharray="6 3"
            />
          )}

          {/* Área preenchida */}
          <Path d={areaPath} fill={`url(#${gradientId})`} />

          {/* Linha principal */}
          <Path
            d={linhaPath}
            fill="none"
            stroke={corLinha}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Ponto atual */}
          <Circle cx={xAtual} cy={yAtual} r="5" fill={corLinha} />
          <Circle cx={xAtual} cy={yAtual} r="9" fill={corLinha} fillOpacity="0.2" />
        </Svg>

        {/* Labels dos dias (fora do SVG para evitar clipping) */}
        <View style={[s.labelsRow, { width: GRAFICO_WIDTH }]}>
          {diasLabel.map((p, i) => {
            const x = getXForIdx(pontos.indexOf(p), pontos.length);
            return (
              <Text
                key={p.dia}
                style={[s.diaLabel, {
                  position: 'absolute',
                  left: x - 10,
                  color: p.dia === pontos[pontos.length - 1].dia ? corLinha : Colors.textMuted,
                  fontWeight: p.dia === pontos[pontos.length - 1].dia ? FontWeight.bold : FontWeight.regular,
                }]}>
                {p.dia}
              </Text>
            );
          })}
        </View>
      </View>

      {/* Legenda min/max */}
      <View style={s.legendaRow}>
        <View style={s.legendaItem}>
          <Text style={s.legendaLabel}>Mínimo</Text>
          <Text style={[s.legendaValor, { color: minVal < 0 ? Colors.despesa : Colors.textSecondary }]}>
            {formatarMoeda(minVal)}
          </Text>
        </View>
        <View style={s.legendaItem}>
          <Text style={s.legendaLabel}>Máximo</Text>
          <Text style={[s.legendaValor, { color: Colors.renda }]}>
            {formatarMoeda(maxVal)}
          </Text>
        </View>
        <View style={s.legendaItem}>
          <Text style={s.legendaLabel}>Dias</Text>
          <Text style={s.legendaValor}>{pontos.length}</Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginHorizontal: Spacing.md,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  titulo: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    color: Colors.textPrimary,
  },
  variacaoWrap: { alignItems: 'flex-end' },
  variacaoTexto: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
  },
  variacaoLabel: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  saldoAtual: {
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.extraBold,
    marginBottom: 2,
  },
  saldoLabel: {
    fontSize: FontSize.xs,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
  },
  graficoWrap: {
    position: 'relative',
    marginBottom: 20,
  },
  labelsRow: {
    position: 'absolute',
    bottom: -18,
    left: 0,
    height: 16,
  },
  diaLabel: {
    fontSize: 10,
    width: 20,
    textAlign: 'center',
  },
  legendaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 8,
    marginTop: 4,
  },
  legendaItem: { alignItems: 'center' },
  legendaLabel: {
    fontSize: 10,
    color: Colors.textMuted,
    marginBottom: 2,
  },
  legendaValor: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: Colors.textPrimary,
  },
  vazio: {
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vazioTexto: {
    fontSize: FontSize.sm,
    color: Colors.textMuted,
  },
});
