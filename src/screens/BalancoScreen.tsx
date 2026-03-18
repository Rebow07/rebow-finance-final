// src/screens/BalancoScreen.tsx
// Balanço entre membros — quem deve quanto a quem

import React, { useMemo } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { useTransacoes } from '../hooks/useTransacoes';
import { formatarMoeda } from '../utils';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';

function getAvatarCor(nome: string): string {
  const cores = ['#8E44AD', '#2980B9', '#27AE60', '#E67E22', '#E74C3C', '#16A085'];
  let hash = 0;
  for (let i = 0; i < nome.length; i++) hash = nome.charCodeAt(i) + ((hash << 5) - hash);
  return cores[Math.abs(hash) % cores.length];
}

interface Debito {
  devedor: string;
  devedorId: string;
  credor: string;
  credorId: string;
  valor: number;
}

export default function BalancoScreen() {
  const { grupoId, mesSelecionado, anoSelecionado, membros, getNomeMembro, usuario } = useApp();
  const { transacoes, carregando } = useTransacoes({ grupoId, mes: mesSelecionado, ano: anoSelecionado });

  const { debitos, gastosPorMembro, totalGeral } = useMemo(() => {
    const despesas = transacoes.filter(t => t.tipo === 'despesa');
    const totalGeral = despesas.reduce((a, t) => a + t.valor, 0);
    const numMembros = membros.length || 1;
    const parcela = totalGeral / numMembros;

    // Gasto por membro
    const gastos: Record<string, number> = {};
    membros.forEach(m => { gastos[m.user_id] = 0; });
    despesas.forEach(t => {
      const uid = t.criado_por;
      gastos[uid] = (gastos[uid] ?? 0) + t.valor;
    });

    // Saldo de cada membro (positivo = credor, negativo = devedor)
    const saldos: Record<string, number> = {};
    membros.forEach(m => {
      saldos[m.user_id] = (gastos[m.user_id] ?? 0) - parcela;
    });

    // Algoritmo de liquidação mínima de dívidas
    const credores = Object.entries(saldos).filter(([, v]) => v > 0).map(([id, v]) => ({ id, val: v }));
    const devedores = Object.entries(saldos).filter(([, v]) => v < 0).map(([id, v]) => ({ id, val: -v }));

    const debitos: Debito[] = [];
    let ci = 0, di = 0;
    while (ci < credores.length && di < devedores.length) {
      const c = credores[ci], d = devedores[di];
      const pagar = Math.min(c.val, d.val);
      if (pagar > 0.01) {
        debitos.push({
          devedor: getNomeMembro(d.id),
          devedorId: d.id,
          credor: getNomeMembro(c.id),
          credorId: c.id,
          valor: Math.round(pagar * 100) / 100,
        });
      }
      c.val -= pagar;
      d.val -= pagar;
      if (c.val < 0.01) ci++;
      if (d.val < 0.01) di++;
    }

    return { debitos, gastosPorMembro: gastos, totalGeral };
  }, [transacoes, membros]);

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <FlatList
        data={membros}
        keyExtractor={m => m.user_id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshing={carregando}
        ListHeaderComponent={() => (
          <View>
            <View style={s.header}>
              <Text style={s.titulo}>Balanço</Text>
              <Text style={s.subtitulo}>Divisão de gastos do mês</Text>
            </View>

            {/* Total geral */}
            <View style={s.totalCard}>
              <Text style={s.totalLabel}>Total gasto no mês</Text>
              <Text style={s.totalValor}>{formatarMoeda(totalGeral)}</Text>
              {membros.length > 0 && (
                <Text style={s.totalParcela}>
                  {formatarMoeda(totalGeral / membros.length)} por pessoa ({membros.length} membros)
                </Text>
              )}
            </View>

            {/* Dívidas */}
            {debitos.length > 0 ? (
              <View style={s.debitosCard}>
                <Text style={s.debitosTitulo}>💸 Quem deve a quem</Text>
                {debitos.map((d, i) => (
                  <View key={i} style={[s.debitoRow, i < debitos.length - 1 && s.debitoRowBorder]}>
                    <View style={[s.avatar, { backgroundColor: getAvatarCor(d.devedor) }]}>
                      <Text style={s.avatarLetra}>{d.devedor.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={s.debitoInfo}>
                      <Text style={s.debitoTexto}>
                        <Text style={{ color: Colors.despesa, fontWeight: FontWeight.bold }}>{d.devedor}</Text>
                        {' deve para '}
                        <Text style={{ color: Colors.renda, fontWeight: FontWeight.bold }}>{d.credor}</Text>
                      </Text>
                    </View>
                    <Text style={s.debitoValor}>{formatarMoeda(d.valor)}</Text>
                  </View>
                ))}
              </View>
            ) : totalGeral > 0 ? (
              <View style={s.equilibradoCard}>
                <Minus size={20} color={Colors.renda} />
                <Text style={s.equilibradoText}>Tudo equilibrado! Ninguém deve nada.</Text>
              </View>
            ) : null}

            <Text style={s.secaoLabel}>Gasto por membro</Text>
          </View>
        )}
        renderItem={({ item: m }) => {
          const gasto = gastosPorMembro[m.user_id] ?? 0;
          const parcela = membros.length > 0 ? totalGeral / membros.length : 0;
          const saldo = gasto - parcela;
          const ehVoce = m.user_id === usuario?.id;

          return (
            <View style={[s.membroCard, ehVoce && s.membroCardDestaque]}>
              <View style={[s.membroAvatar, { backgroundColor: getAvatarCor(m.nome) }]}>
                <Text style={s.membroAvatarLetra}>{m.nome.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={s.membroInfo}>
                <Text style={s.membroNome}>
                  {m.nome}{ehVoce ? ' (você)' : ''}
                </Text>
                <Text style={s.membroGasto}>gastou {formatarMoeda(gasto)}</Text>
              </View>
              <View style={s.membroSaldoWrap}>
                <Text style={[s.membroSaldo, { color: saldo >= 0 ? Colors.renda : Colors.despesa }]}>
                  {saldo >= 0 ? '+' : ''}{formatarMoeda(saldo)}
                </Text>
                <Text style={s.membroSaldoLabel}>
                  {saldo >= 0 ? 'a receber' : 'a pagar'}
                </Text>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={() => (
          !carregando && membros.length === 0 ? (
            <View style={s.vazio}>
              <Text style={s.vazioEmoji}>👥</Text>
              <Text style={s.vazioTitulo}>Nenhum membro no grupo</Text>
              <Text style={s.vazioSub}>Convide pessoas para dividir os gastos.</Text>
            </View>
          ) : carregando ? <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} /> : null
        )}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  titulo: { fontSize: FontSize.xxl, fontWeight: FontWeight.extraBold, color: Colors.textPrimary },
  subtitulo: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  totalCard: {
    backgroundColor: Colors.surface, borderRadius: BorderRadius.lg,
    marginHorizontal: Spacing.md, padding: Spacing.md, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.border, alignItems: 'center',
  },
  totalLabel: { fontSize: FontSize.xs, color: Colors.textMuted, marginBottom: 4 },
  totalValor: { fontSize: FontSize.xxxl, fontWeight: FontWeight.extraBold, color: Colors.textPrimary },
  totalParcela: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 4 },
  debitosCard: {
    backgroundColor: Colors.surface, borderRadius: BorderRadius.lg,
    marginHorizontal: Spacing.md, padding: Spacing.md, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.primary,
  },
  debitosTitulo: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginBottom: 12 },
  debitoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  debitoRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  avatarLetra: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: '#FFF' },
  debitoInfo: { flex: 1 },
  debitoTexto: { fontSize: FontSize.sm, color: Colors.textPrimary },
  debitoValor: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.despesa },
  equilibradoCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.rendaLight, borderRadius: BorderRadius.md,
    marginHorizontal: Spacing.md, padding: 12, marginBottom: 10,
  },
  equilibradoText: { fontSize: FontSize.sm, color: Colors.renda, fontWeight: FontWeight.semiBold },
  secaoLabel: { fontSize: FontSize.sm, color: Colors.textSecondary, paddingHorizontal: Spacing.md, marginBottom: 8, marginTop: 4 },
  membroCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.cardBg, borderRadius: BorderRadius.md,
    marginHorizontal: Spacing.md, marginBottom: 8,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadow.sm,
  },
  membroCardDestaque: { borderColor: Colors.primary, borderWidth: 1.5 },
  membroAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  membroAvatarLetra: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: '#FFF' },
  membroInfo: { flex: 1 },
  membroNome: { fontSize: FontSize.md, fontWeight: FontWeight.semiBold, color: Colors.textPrimary },
  membroGasto: { fontSize: FontSize.xs, color: Colors.textMuted, marginTop: 2 },
  membroSaldoWrap: { alignItems: 'flex-end' },
  membroSaldo: { fontSize: FontSize.md, fontWeight: FontWeight.bold },
  membroSaldoLabel: { fontSize: FontSize.xs, color: Colors.textMuted },
  vazio: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32 },
  vazioEmoji: { fontSize: 56, marginBottom: 16 },
  vazioTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginBottom: 8 },
  vazioSub: { fontSize: FontSize.sm, color: Colors.textSecondary, textAlign: 'center' },
});
