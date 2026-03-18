// src/services/ia.service.ts
// Serviço central de IA — usa a API da Anthropic
// As 4 features: análise, categorização, previsão e sugestões

import { Transacao } from '../types';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-20250514';

// ── Helper base ──────────────────────────────────────────────────────
async function chamarIA(prompt: string, maxTokens = 500): Promise<string> {
  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Erro na API: ${response.status}`);
  }

  const data = await response.json();
  return data.content?.[0]?.text ?? '';
}

// ── Formata contexto financeiro para o prompt ──────────────────────
function formatarContexto(
  transacoes: Transacao[],
  transacoesAnteriores: Transacao[],
  totalRendas: number,
  mes: number,
  ano: number,
): string {
  const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                 'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

  const despesasMes = transacoes.filter(t => t.tipo === 'despesa');
  const totalDespesas = despesasMes.reduce((a, t) => a + t.valor, 0);
  const saldo = totalRendas - totalDespesas;

  // Agrupa por categoria
  const porCategoria: Record<string, number> = {};
  despesasMes.forEach(t => {
    porCategoria[t.categoria] = (porCategoria[t.categoria] ?? 0) + t.valor;
  });
  const catOrdenadas = Object.entries(porCategoria)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([cat, val]) => `  ${cat}: R$${val.toFixed(2)}`)
    .join('\n');

  // Mês anterior
  const despesasAnt = transacoesAnteriores.filter(t => t.tipo === 'despesa');
  const totalAnt = despesasAnt.reduce((a, t) => a + t.valor, 0);

  const diaAtual = new Date().getDate();
  const diasNoMes = new Date(ano, mes, 0).getDate();

  return `
Mês: ${MESES[mes - 1]} ${ano} (dia ${diaAtual} de ${diasNoMes})
Renda mensal: R$${totalRendas.toFixed(2)}
Total de despesas até agora: R$${totalDespesas.toFixed(2)}
Saldo atual: R$${saldo.toFixed(2)}
Despesas do mês anterior: R$${totalAnt.toFixed(2)}
Número de transações: ${despesasMes.length}

Gastos por categoria este mês:
${catOrdenadas || '  (sem despesas ainda)'}
`.trim();
}

// ─────────────────────────────────────────────
// 1. ANÁLISE DE GASTOS
// ─────────────────────────────────────────────
export interface AnaliseGastos {
  resumo: string;         // frase curta de status
  insights: string[];     // 2-3 observações objetivas
  alerta?: string;        // alerta se houver problema
  status: 'ok' | 'atencao' | 'critico';
}

export async function analisarGastos(
  transacoes: Transacao[],
  transacoesAnteriores: Transacao[],
  totalRendas: number,
  mes: number,
  ano: number,
): Promise<AnaliseGastos> {
  const contexto = formatarContexto(transacoes, transacoesAnteriores, totalRendas, mes, ano);

  const prompt = `Você é um assistente financeiro pessoal brasileiro. Analise os dados abaixo e responda APENAS em JSON válido, sem texto extra.

${contexto}

Retorne APENAS este JSON (sem markdown, sem explicações):
{
  "resumo": "frase curta de até 10 palavras sobre o status financeiro",
  "insights": ["observação 1 objetiva", "observação 2 objetiva", "observação 3 objetiva"],
  "alerta": "mensagem de alerta se houver problema sério, ou null",
  "status": "ok" ou "atencao" ou "critico"
}`;

  const resposta = await chamarIA(prompt, 400);
  const json = JSON.parse(resposta.replace(/```json|```/g, '').trim());
  return json as AnaliseGastos;
}

// ─────────────────────────────────────────────
// 2. CATEGORIZAÇÃO AUTOMÁTICA
// ─────────────────────────────────────────────
export async function categorizarTitulo(titulo: string): Promise<string> {
  const categorias = [
    'compras', 'comida', 'mercado', 'transporte', 'combustivel',
    'casa', 'saude', 'lazer', 'contas', 'educacao', 'viagem',
    'beleza', 'eletronicos', 'pet', 'presente', 'restaurante',
    'academia', 'streaming', 'outros',
  ];

  const prompt = `Você é um categorizador de despesas financeiras. Dada a descrição abaixo, retorne APENAS o nome da categoria mais adequada da lista.

Descrição: "${titulo}"

Categorias disponíveis: ${categorias.join(', ')}

Retorne APENAS uma palavra da lista acima, sem pontuação, sem explicação.`;

  const resposta = await chamarIA(prompt, 20);
  const categoria = resposta.trim().toLowerCase().replace(/[^a-z]/g, '');
  return categorias.includes(categoria) ? categoria : 'outros';
}

// ─────────────────────────────────────────────
// 3. PREVISÃO DE FECHAMENTO DO MÊS
// ─────────────────────────────────────────────
export interface PrevisaoMes {
  valorPrevisto: number;
  tendencia: 'acima' | 'abaixo' | 'similar';
  percentualVariacao: number;
  mensagem: string;
  diaFechamento: number;
}

export async function preverFechamento(
  transacoes: Transacao[],
  transacoesAnteriores: Transacao[],
  totalRendas: number,
  mes: number,
  ano: number,
): Promise<PrevisaoMes> {
  const contexto = formatarContexto(transacoes, transacoesAnteriores, totalRendas, mes, ano);
  const diaAtual = new Date().getDate();
  const diasNoMes = new Date(ano, mes, 0).getDate();

  const prompt = `Você é um analista financeiro. Com base nos dados abaixo, projete o total de gastos ao fim do mês. Responda APENAS em JSON válido.

${contexto}

Calcule: se o gasto diário médio até agora se mantiver pelos dias restantes (${diasNoMes - diaAtual} dias), qual será o total ao fim do mês?

Retorne APENAS este JSON (sem markdown):
{
  "valorPrevisto": numero com o total previsto de despesas ao fim do mês,
  "tendencia": "acima" se vai gastar mais que o mês anterior, "abaixo" se vai gastar menos, "similar" se parecido,
  "percentualVariacao": numero com a variação percentual em relação ao mês anterior (pode ser negativo),
  "mensagem": "frase curta e direta de até 12 palavras sobre a previsão",
  "diaFechamento": ${diasNoMes}
}`;

  const resposta = await chamarIA(prompt, 300);
  const json = JSON.parse(resposta.replace(/```json|```/g, '').trim());
  return json as PrevisaoMes;
}

// ─────────────────────────────────────────────
// 4. SUGESTÕES DE ECONOMIA
// ─────────────────────────────────────────────
export interface SugestaoEconomia {
  titulo: string;
  descricao: string;
  economiaEstimada: number;
  categoria: string;
  prioridade: 'alta' | 'media' | 'baixa';
}

export async function gerarSugestoes(
  transacoes: Transacao[],
  transacoesAnteriores: Transacao[],
  totalRendas: number,
  mes: number,
  ano: number,
): Promise<SugestaoEconomia[]> {
  const contexto = formatarContexto(transacoes, transacoesAnteriores, totalRendas, mes, ano);

  const prompt = `Você é um consultor financeiro pessoal brasileiro. Com base nos dados abaixo, gere 3 sugestões práticas de economia. Responda APENAS em JSON válido.

${contexto}

Retorne APENAS este JSON (sem markdown):
[
  {
    "titulo": "título curto da sugestão (máx 6 palavras)",
    "descricao": "explicação prática de até 15 palavras com valores reais dos dados",
    "economiaEstimada": numero com economia mensal estimada em reais,
    "categoria": "nome da categoria relacionada",
    "prioridade": "alta" ou "media" ou "baixa"
  }
]

Seja específico com os valores reais dos dados. Ex: "Você gasta R$X em Y, reduzindo para R$Z economiza R$W/mês".`;

  const resposta = await chamarIA(prompt, 600);
  const json = JSON.parse(resposta.replace(/```json|```/g, '').trim());
  return json as SugestaoEconomia[];
}
