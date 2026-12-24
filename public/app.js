import { POSICOES, buscar, codigos, mesmaLampada, preparar } from './busca.js';

const POR_PAGINA = 30;
const PRINCIPAIS = ['baixo', 'alto', 'milha'];
const $ = (id) => document.getElementById(id);
const campos = { texto: $('busca'), marca: $('marca'), ano: $('ano'), posicao: $('posicao'), lampada: $('lampada') };

let registros = [];
let limite = POR_PAGINA;

function el(tag, classe, ...filhos) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  no.append(...filhos);
  return no;
}

const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

function anos(r) {
  if (r.ate === null) return `${r.de} em diante`;
  return r.de === r.ate ? `${r.de}` : `${r.de} a ${r.ate}`;
}

/** O código em destaque e a ressalva ("opcional", "peças paralelas") menor. */
function valorLampada(valor) {
  return valor.split(/(\([^)]*\))/).filter((p) => p.trim()).map((parte) =>
    parte.startsWith('(')
      ? el('small', '', parte.slice(1, -1))
      : el('span', '', parte.trim()));
}

function encaixe(nome, valor, classe, vazio) {
  const caixa = el('span', `encaixe ${classe}`, el('span', 'rotulo', nome));
  if (valor) {
    const codigo = el('span', 'codigo', ...valorLampada(valor));
    if (valor.replace(/\([^)]*\)/g, '').trim().length > 6) codigo.classList.add('longo');
    caixa.append(codigo);
  } else {
    caixa.append(el('span', 'codigo sem-dado', vazio));
  }
  return caixa;
}

function encaixesPrincipais(l) {
  const milha = encaixe('Milha', l.milha, 'milha', 'Sem informação');
  if (mesmaLampada(l)) {
    const unico = encaixe('Baixo e alto', l.baixo, 'unico', '');
    unico.append(el('span', 'nota', 'na mesma lâmpada'));
    return [unico, milha];
  }
  return [encaixe('Baixo', l.baixo, 'baixo', 'Conferir'), encaixe('Alto', l.alto, 'alto', 'Conferir'), milha];
}

function detalhes(r) {
  const lista = el('dl', 'outras');
  for (const [chave, nome] of POSICOES) {
    if (PRINCIPAIS.includes(chave) || !r.lampadas[chave]) continue;
    lista.append(el('div', '', el('dt', '', nome), el('dd', '', r.lampadas[chave])));
  }
  const corpo = el('div', 'corpo');
  corpo.append(lista.childElementCount ? lista : el('p', '', 'A planilha não informa as outras lâmpadas deste veículo.'));
  if (r.conferir) corpo.append(el('p', 'aviso', el('strong', '', 'A conferir: '), r.conferir));
  if (!r.validada) corpo.append(el('p', 'pendente', 'Dados de catálogo e pesquisa, ainda sem validação final.'));
  return corpo;
}

function aplicacao(r) {
  const quem = el('span', 'quem', el('span', 'anos', anos(r)), el('span', 'versao', r.versao || 'Todas as versões'));
  if (r.bloco && r.bloco !== 'Não informado') quem.append(el('span', 'bloco', r.bloco));
  if (r.validada) quem.append(el('span', 'selo ok', 'Validada'));
  else if (r.conferir) quem.append(el('span', 'selo', 'A conferir'));
  return el('details', 'aplicacao',
    el('summary', '', quem, el('span', 'encaixes', ...encaixesPrincipais(r.lampadas)), el('span', 'abrir', 'Outras lâmpadas')),
    detalhes(r));
}

function cartao(g) {
  return el('section', 'modelo',
    el('header', '', el('h2', '', g.modelo), el('span', 'marca', g.marca)),
    ...g.itens.map(aplicacao));
}

function listaDeMarcas() {
  const contagem = new Map();
  for (const r of registros) {
    if (!contagem.has(r.marca)) contagem.set(r.marca, new Set());
    contagem.get(r.marca).add(r.modelo);
  }
  const lista = el('div', 'marcas');
  for (const marca of [...contagem.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'))) {
    const botao = el('button', '', el('span', '', marca), el('small', '', plural(contagem.get(marca).size, 'modelo', 'modelos')));
    botao.type = 'button';
    botao.addEventListener('click', () => {
      campos.marca.value = marca;
      atualizar();
      window.scrollTo({ top: 0 });
    });
    lista.append(botao);
  }
  return el('section', '', el('h2', 'titulo', 'Escolha a montadora'), lista);
}

function filtros() {
  const ano = Number(campos.ano.value);
  return {
    texto: campos.texto.value.trim(),
    marca: campos.marca.value,
    ano: /^(19|20)\d\d$/.test(campos.ano.value) ? ano : null,
    posicao: campos.posicao.value,
    lampada: campos.lampada.value,
  };
}

/** Guarda a busca no endereço, para poder salvar ou mandar o link. */
function guardarNoEndereco(f) {
  const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
  history.replaceState(null, '', p.size ? `?${p}` : location.pathname);
}

function mostrar() {
  const f = filtros();
  const vazio = !Object.values(f).some(Boolean);
  $('limpar').hidden = !Object.values(campos).some((c) => c.value);
  guardarNoEndereco(f);

  if (vazio) {
    const modelos = new Set(registros.map((r) => `${r.marca}|${r.modelo}`)).size;
    $('contagem').textContent = `${plural(modelos, 'modelo', 'modelos')} e ${plural(registros.length, 'aplicação', 'aplicações')} na base`;
    $('resultados').replaceChildren(listaDeMarcas());
    return;
  }

  const grupos = buscar(registros, f);
  const total = grupos.reduce((n, g) => n + g.itens.length, 0);
  $('contagem').textContent = `${plural(grupos.length, 'modelo', 'modelos')}, ${plural(total, 'aplicação', 'aplicações')}`;

  if (!total) {
    $('resultados').replaceChildren(el('div', 'nada',
      el('h2', 'titulo', 'Nenhum veículo encontrado'),
      el('p', '', 'Confira a grafia, tire o ano ou limpe os filtros. Também dá para buscar só pelo modelo, como “Corsa”.')));
    return;
  }

  const partes = grupos.slice(0, limite).map(cartao);
  if (grupos.length > limite) {
    const mais = el('button', 'mais', `Mostrar mais (faltam ${plural(grupos.length - limite, 'modelo', 'modelos')})`);
    mais.type = 'button';
    mais.addEventListener('click', () => { limite += POR_PAGINA; mostrar(); });
    partes.push(mais);
  }
  $('resultados').replaceChildren(...partes);
}

function atualizar() {
  limite = POR_PAGINA;
  mostrar();
}

function preencherListas() {
  const ordem = new Intl.Collator('pt-BR', { numeric: true }).compare;
  for (const m of [...new Set(registros.map((r) => r.marca))].sort(ordem)) campos.marca.append(new Option(m, m));
  for (const [chave, nome] of POSICOES) campos.posicao.append(new Option(nome, chave));
  const todas = registros.flatMap((r) => Object.values(r.lampadas).flatMap(codigos));
  for (const c of [...new Set(todas)].sort(ordem)) campos.lampada.append(new Option(c, c));
}

async function iniciar() {
  try {
    const resposta = await fetch('data/aplicacoes.json');
    if (!resposta.ok) throw new Error(`erro ${resposta.status}`);
    registros = preparar(await resposta.json());
  } catch {
    $('contagem').textContent = '';
    $('resultados').replaceChildren(el('div', 'nada',
      el('h2', 'titulo', 'Não foi possível carregar os dados'),
      el('p', '', 'Verifique a internet e atualize a página.')));
    return;
  }

  preencherListas();
  const inicial = new URLSearchParams(location.search);
  for (const [nome, campo] of Object.entries(campos)) campo.value = inicial.get(nome) ?? '';

  campos.texto.addEventListener('input', atualizar);
  campos.ano.addEventListener('input', atualizar);
  for (const c of [campos.marca, campos.posicao, campos.lampada]) c.addEventListener('change', atualizar);
  $('formulario').addEventListener('submit', (e) => { e.preventDefault(); campos.texto.blur(); });
  $('limpar').addEventListener('click', () => {
    for (const c of Object.values(campos)) c.value = '';
    atualizar();
    campos.texto.focus();
  });
  mostrar();
}

iniciar();
