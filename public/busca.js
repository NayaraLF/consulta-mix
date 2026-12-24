// Regras de busca, sem nada de tela, para poderem ser testadas em testes/.

export const POSICOES = [
  ['baixo', 'Farol baixo'],
  ['alto', 'Farol alto'],
  ['milha', 'Milha / neblina'],
  ['meia_luz', 'Meia luz'],
  ['seta_dianteira', 'Seta dianteira'],
  ['seta_lateral', 'Seta lateral'],
  ['seta_traseira', 'Seta traseira'],
  ['lanterna', 'Lanterna traseira'],
  ['freio', 'Luz de freio'],
  ['re', 'Ré'],
  ['placa', 'Placa'],
  ['teto', 'Cortesia / teto'],
  ['porta_luvas', 'Porta-luvas'],
  ['porta_malas', 'Porta-malas'],
];

// Outros nomes comerciais do mesmo encaixe.
const APELIDOS = {
  t10: 'w5w',
  9004: 'hb1',
  9005: 'hb3',
  9006: 'hb4',
  9007: 'hb5',
  9008: 'h13',
  9012: 'hir2',
  880: 'h27',
  881: 'h27',
};

// Grafias comuns que são diferentes da usada na planilha.
const GRAFIAS = {
  tribeca: 'tribecca',
  beetle: 'beatle',
  apolo: 'apollo',
  jimmy: 'jimny',
  versailes: 'versailles',
  rei: 'rey',
};

// Lâmpadas que têm o baixo e o alto dentro do mesmo bulbo.
const BAIXO_E_ALTO_JUNTOS = new Set(['H4', 'HB1', 'HB5', 'H13', 'H19', 'R2']);

const IGNORADAS = new Set(['lampada', 'lampadas', 'de', 'do', 'da', 'para']);

// "New Civic", "Novo Uno": ajudam na ordem, mas não eliminam o modelo.
const OPCIONAIS = new Set(['new', 'novo', 'nova']);

export const semAcento = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const juntar = (s) => semAcento(s).replace(/[^a-z0-9]/g, '');
const palavras = (s) => semAcento(s).split(/[^a-z0-9]+/).filter(Boolean);

/** "H3 (opcional) / H1 (peças paralelas)" -> ["H3", "H1"] */
export function codigos(lampada) {
  return lampada
    .replace(/\([^)]*\)/g, '')
    .split(/\s+(?:\/|\+|ou)\s+/)
    .map((c) => c.replace(/\s+(AM|integrado)$/, '').trim())
    .filter(Boolean);
}

export function mesmaLampada(lampadas) {
  return lampadas.baixo === lampadas.alto && BAIXO_E_ALTO_JUNTOS.has(lampadas.baixo);
}

/** Palavras do texto, mais as versões sem espaço ou hífen: "HR-V" -> hr, v, hrv. */
function termosDoTexto(texto) {
  return new Set([...palavras(texto), ...texto.split(/\s+/).map(juntar), juntar(texto)].filter(Boolean));
}

export function preparar(registros) {
  return registros.map((r) => {
    const porPosicao = Object.fromEntries(
      Object.entries(r.lampadas).map(([p, valor]) => [p, codigos(valor)]));
    return {
      ...r,
      codigos: porPosicao,
      indice: {
        modelo: termosDoTexto(r.modelo),
        marca: termosDoTexto(r.marca),
        resto: termosDoTexto(`${r.versao} ${r.bloco}`),
        lampadas: new Set(Object.values(porPosicao).flat().map(juntar)),
      },
    };
  });
}

export const noAno = (r, ano) => ano >= r.de && (r.ate === null || ano <= r.ate);

const comeca = (conjunto, termo) => [...conjunto].some((p) => p.startsWith(termo));

/** Pontos do termo neste registro; 0 quando não combina. */
function pontos(r, termo, conhecidas) {
  if (r.indice.modelo.has(termo)) return 8;
  const lampada = APELIDOS[termo] ?? termo;
  if (conhecidas.has(lampada)) return r.indice.lampadas.has(lampada) ? 2 : 0;
  if (comeca(r.indice.modelo, termo)) return 5;
  if (comeca(r.indice.marca, termo)) return 3;
  if (/^(19|20)\d\d$/.test(termo) && noAno(r, Number(termo))) return 2;
  if (r.indice.resto.has(termo) || (termo.length > 2 && comeca(r.indice.resto, termo))) return 1;
  return 0;
}

/**
 * Todos os termos precisam combinar. Devolve os registros agrupados por
 * modelo, com o modelo mais parecido com a busca primeiro.
 */
export function buscar(registros, { texto = '', marca = '', ano = null, posicao = '', lampada = '' } = {}) {
  const termos = texto.replace(/vera\s+cruz/i, 'veracruz').split(/\s+/).map(juntar)
    .filter((t) => t && !IGNORADAS.has(t)).map((t) => GRAFIAS[t] ?? t);
  const conhecidas = new Set(registros.flatMap((r) => [...r.indice.lampadas]));
  const grupos = new Map();

  for (const r of registros) {
    if (marca && r.marca !== marca) continue;
    if (ano && !noAno(r, ano)) continue;
    if (lampada || posicao) {
      const lista = posicao ? r.codigos[posicao] ?? [] : Object.values(r.codigos).flat();
      if (lampada ? !lista.includes(lampada) : !lista.length) continue;
    }
    const notas = termos.map((t) => pontos(r, t, conhecidas));
    if (notas.some((n, i) => n === 0 && !OPCIONAIS.has(termos[i]))) continue;

    const chave = `${r.marca}|${r.modelo}`;
    if (!grupos.has(chave)) grupos.set(chave, { marca: r.marca, modelo: r.modelo, nota: 0, itens: [] });
    const grupo = grupos.get(chave);
    grupo.nota = Math.max(grupo.nota, notas.reduce((a, b) => a + b, 0));
    grupo.itens.push(r);
  }

  const ordem = new Intl.Collator('pt-BR', { numeric: true });
  const lista = [...grupos.values()];
  lista.forEach((g) => g.itens.sort((a, b) => a.de - b.de || a.linha - b.linha));
  return lista.sort((a, b) =>
    b.nota - a.nota || ordem.compare(a.marca, b.marca) || ordem.compare(a.modelo, b.modelo));
}
