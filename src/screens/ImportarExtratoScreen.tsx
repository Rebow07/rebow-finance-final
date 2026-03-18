// src/screens/ImportarExtratoScreen.tsx
// Importa CSV de extrato bancário e lança despesas automaticamente

import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, ScrollView, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { X, Upload, Check, AlertCircle, FileText, Trash2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { transacoesService } from '../services/transacoes.service';
import { categorizarTitulo } from '../services/ia.service';
import { getCategoriaById } from '../constants';
import { formatarMoeda } from '../utils';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '../theme';
import CategoriaIcon from '../components/CategoriaIcon';
import { TransacaoInsert } from '../types';

interface LinhaCSV {
  id: string;
  titulo: string;
  valor: number;
  data: string;
  categoria: string;
  selecionada: boolean;
  categorizando: boolean;
}

// Parsea diferentes formatos de CSV bancário brasileiro
function parsearCSV(conteudo: string): Omit<LinhaCSV, 'categoria' | 'selecionada' | 'categorizando'>[] {
  const linhas = conteudo.split('\n').map(l => l.trim()).filter(Boolean);
  const resultado: Omit<LinhaCSV, 'categoria' | 'selecionada' | 'categorizando'>[] = [];

  for (let i = 1; i < linhas.length; i++) {
    const cols = linhas[i].split(/[,;]/).map(c => c.replace(/"/g, '').trim());
    if (cols.length < 2) continue;

    // Tenta detectar coluna de valor (número negativo = despesa)
    let valor = 0;
    let titulo = '';
    let data = '';

    for (const col of cols) {
      const num = parseFloat(col.replace(/\./g, '').replace(',', '.'));
      if (!isNaN(num) && Math.abs(num) > 0) {
        valor = Math.abs(num);
        continue;
      }
      // Data no formato DD/MM/YYYY ou YYYY-MM-DD
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(col)) {
        const [d, m, y] = col.split('/');
        data = `${y}-${m}-${d}`;
        continue;
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(col)) {
        data = col;
        continue;
      }
      if (col.length > 3 && !titulo) titulo = col;
    }

    if (valor > 0 && titulo) {
      resultado.push({
        id: `${i}`,
        titulo: titulo.substring(0, 60),
        valor,
        data: data || new Date().toISOString().split('T')[0],
      });
    }
  }

  return resultado.slice(0, 100); // Limita a 100 itens
}

export default function ImportarExtratoScreen() {
  const nav = useNavigation();
  const { grupoId, usuario, nomeUsuario } = useApp();

  const [linhas, setLinhas] = useState<LinhaCSV[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [categorizandoTodos, setCategorizandoTodos] = useState(false);
  const [importadas, setImportadas] = useState(0);

  async function selecionarArquivo() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', 'application/octet-stream'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      setCarregando(true);
      const conteudo = await FileSystem.readAsStringAsync(result.assets[0].uri);
      const parsed = parsearCSV(conteudo);

      if (parsed.length === 0) {
        Alert.alert('Erro', 'Não foi possível ler o arquivo. Verifique se é um CSV válido.');
        setCarregando(false);
        return;
      }

      const linhasIniciais: LinhaCSV[] = parsed.map(p => ({
        ...p,
        categoria: 'outros',
        selecionada: true,
        categorizando: false,
      }));

      setLinhas(linhasIniciais);
      setCarregando(false);

      // Categoriza com IA em background
      categorizarTodos(linhasIniciais);
    } catch (e) {
      setCarregando(false);
      Alert.alert('Erro', 'Não foi possível ler o arquivo.');
    }
  }

  async function categorizarTodos(lista: LinhaCSV[]) {
    setCategorizandoTodos(true);
    const novas = [...lista];

    for (let i = 0; i < novas.length; i++) {
      novas[i] = { ...novas[i], categorizando: true };
      setLinhas([...novas]);
      try {
        const cat = await categorizarTitulo(novas[i].titulo);
        novas[i] = { ...novas[i], categoria: cat, categorizando: false };
      } catch {
        novas[i] = { ...novas[i], categorizando: false };
      }
      setLinhas([...novas]);
    }
    setCategorizandoTodos(false);
  }

  function toggleLinha(id: string) {
    setLinhas(prev => prev.map(l => l.id === id ? { ...l, selecionada: !l.selecionada } : l));
  }

  function removerLinha(id: string) {
    setLinhas(prev => prev.filter(l => l.id !== id));
  }

  function selecionarTodas(sel: boolean) {
    setLinhas(prev => prev.map(l => ({ ...l, selecionada: sel })));
  }

  async function importar() {
    const selecionadas = linhas.filter(l => l.selecionada);
    if (selecionadas.length === 0) return Alert.alert('Atenção', 'Selecione ao menos uma transação.');

    Alert.alert(
      'Confirmar importação',
      `Deseja importar ${selecionadas.length} transação(ões)?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Importar', onPress: executarImportacao },
      ]
    );
  }

  async function executarImportacao() {
    const selecionadas = linhas.filter(l => l.selecionada);
    setImportando(true);
    try {
      const transacoes: TransacaoInsert[] = selecionadas.map(l => ({
        grupo_id: grupoId,
        criado_por: usuario?.id ?? '',
        criado_por_nome: nomeUsuario || null,
        titulo: l.titulo,
        valor: l.valor,
        categoria: l.categoria,
        tipo: 'despesa' as const,
        data: l.data,
        fixo: false,
        parcelado: false,
        cartao_id: null,
      }));

      await transacoesService.inserirLote(transacoes);
      setImportadas(transacoes.length);
      setLinhas([]);
      Alert.alert('✅ Importado!', `${transacoes.length} despesa(s) importada(s) com sucesso!`, [
        { text: 'OK', onPress: () => nav.goBack() }
      ]);
    } catch (e: any) {
      Alert.alert('Erro', e.message);
    } finally {
      setImportando(false);
    }
  }

  const selecionadas = linhas.filter(l => l.selecionada).length;

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => nav.goBack()} style={s.iconBtn}>
          <X size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.headerTitulo}>Importar Extrato</Text>
        <View style={{ width: 40 }} />
      </View>

      {linhas.length === 0 ? (
        <ScrollView contentContainerStyle={s.uploadArea}>
          <View style={s.uploadCard}>
            <FileText size={48} color={Colors.primary} style={{ marginBottom: 16 }} />
            <Text style={s.uploadTitulo}>Selecione seu extrato CSV</Text>
            <Text style={s.uploadSub}>
              Compatível com Nubank, Itaú, Bradesco, Santander e outros bancos.
              {'\n\n'}O arquivo deve estar no formato CSV com colunas de data, descrição e valor.
            </Text>
            <TouchableOpacity style={s.uploadBtn} onPress={selecionarArquivo} disabled={carregando}>
              {carregando
                ? <ActivityIndicator color={Colors.textPrimary} />
                : <>
                  <Upload size={18} color={Colors.textPrimary} />
                  <Text style={s.uploadBtnText}>Selecionar arquivo CSV</Text>
                </>}
            </TouchableOpacity>
          </View>

          <View style={s.dicaCard}>
            <AlertCircle size={14} color={Colors.primary} />
            <Text style={s.dicaText}>
              A IA categoriza automaticamente cada transação baseado no nome.
            </Text>
          </View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          {/* Barra de ações */}
          <View style={s.acaoBar}>
            <Text style={s.acaoInfo}>{selecionadas}/{linhas.length} selecionadas</Text>
            <TouchableOpacity onPress={() => selecionarTodas(true)}>
              <Text style={s.acaoLink}>Todas</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => selecionarTodas(false)}>
              <Text style={s.acaoLink}>Nenhuma</Text>
            </TouchableOpacity>
            {categorizandoTodos && (
              <View style={s.categorizandoBadge}>
                <ActivityIndicator size="small" color={Colors.primaryDark} />
                <Text style={s.categorizandoText}>Categorizando...</Text>
              </View>
            )}
          </View>

          <FlatList
            data={linhas}
            keyExtractor={i => i.id}
            contentContainerStyle={{ paddingBottom: 100 }}
            renderItem={({ item }) => {
              const cat = getCategoriaById(item.categoria);
              return (
                <TouchableOpacity
                  style={[s.linhaCard, item.selecionada && s.linhaCardSel]}
                  onPress={() => toggleLinha(item.id)}
                  activeOpacity={0.7}>
                  <View style={[s.linhaCheck, item.selecionada && s.linhaCheckSel]}>
                    {item.selecionada && <Check size={12} color="#FFF" strokeWidth={3} />}
                  </View>
                  <View style={[s.catIcon, { backgroundColor: `${cat.cor}18` }]}>
                    {item.categorizando
                      ? <ActivityIndicator size="small" color={cat.cor} />
                      : <CategoriaIcon iconName={cat.icon} cor={cat.cor} size={16} />}
                  </View>
                  <View style={s.linhaInfo}>
                    <Text style={s.linhaTitulo} numberOfLines={1}>{item.titulo}</Text>
                    <Text style={s.linhaData}>{item.data.split('-').reverse().join('/')} · {cat.label}</Text>
                  </View>
                  <Text style={s.linhaValor}>{formatarMoeda(item.valor)}</Text>
                  <TouchableOpacity onPress={() => removerLinha(item.id)} style={s.removeBtn}>
                    <Trash2 size={14} color={Colors.despesa} />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            }}
          />

          {/* Botão importar */}
          <View style={s.importarBarra}>
            <TouchableOpacity style={[s.importarBtn, !selecionadas && { opacity: 0.5 }]} onPress={importar} disabled={importando || !selecionadas}>
              {importando
                ? <ActivityIndicator color={Colors.textPrimary} />
                : <>
                  <Upload size={18} color={Colors.textPrimary} />
                  <Text style={s.importarBtnText}>Importar {selecionadas} despesa(s)</Text>
                </>}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  uploadArea: { padding: Spacing.lg, flexGrow: 1, justifyContent: 'center' },
  uploadCard: { backgroundColor: Colors.surface, borderRadius: BorderRadius.xl, padding: Spacing.xl, alignItems: 'center', borderWidth: 2, borderColor: Colors.primary, borderStyle: 'dashed', marginBottom: Spacing.md },
  uploadTitulo: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.textPrimary, marginBottom: 8, textAlign: 'center' },
  uploadSub: { fontSize: FontSize.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.lg },
  uploadBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingHorizontal: 24, paddingVertical: 16, ...Shadow.md },
  uploadBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
  dicaCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.primaryLight, borderRadius: BorderRadius.md, padding: 12 },
  dicaText: { flex: 1, fontSize: FontSize.xs, color: Colors.primaryDark, lineHeight: 18 },
  acaoBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: Spacing.md, paddingVertical: 10, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  acaoInfo: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semiBold },
  acaoLink: { fontSize: FontSize.sm, color: Colors.primaryDark, fontWeight: FontWeight.bold },
  categorizandoBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' as any, backgroundColor: Colors.primaryLight, borderRadius: BorderRadius.full, paddingHorizontal: 8, paddingVertical: 3 },
  categorizandoText: { fontSize: 10, color: Colors.primaryDark },
  linhaCard: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  linhaCardSel: { backgroundColor: Colors.primaryLight },
  linhaCheck: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center', marginRight: 10, backgroundColor: Colors.surface },
  linhaCheckSel: { backgroundColor: Colors.primary, borderColor: Colors.primaryDark },
  catIcon: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  linhaInfo: { flex: 1 },
  linhaTitulo: { fontSize: FontSize.sm, fontWeight: FontWeight.semiBold, color: Colors.textPrimary },
  linhaData: { fontSize: FontSize.xs, color: Colors.textMuted, marginTop: 2 },
  linhaValor: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.despesa, marginRight: 8 },
  removeBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  importarBarra: { padding: Spacing.md, backgroundColor: Colors.background, borderTopWidth: 1, borderTopColor: Colors.border },
  importarBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 16, ...Shadow.md },
  importarBtnText: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.textPrimary },
});
