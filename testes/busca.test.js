import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buscar, codigos, mesmaLampada, noAno, preparar } from '../public/busca.js';

const dados = preparar(JSON.parse(readFileSync(new URL('../public/data/aplicacoes.json', import.meta.url))));
const itens = (filtros) => buscar(dados, filtros).flatMap((g) => g.itens);

test('separa os códigos de uma posição com mais de uma lâmpada', () => {
  assert.deepEqual(codigos('H3 (opcional) / H1 (peças paralelas)'), ['H3', 'H1']);
  assert.deepEqual(codigos('P21/5W + W5W'), ['P21/5W', 'W5W']);
  assert.deepEqual(codigos('LED integrado'), ['LED']);
});

test('modelo com nome igual vem antes do nome parecido', () => {
  assert.equal(buscar(dados, { texto: 'gol' })[0].modelo.split(' ')[0], 'Gol');
});

test('modelo e ano combinam ao mesmo tempo', () => {
  const r = itens({ texto: 'corolla 2010' });
  assert.ok(r.length);
  assert.ok(r.every((x) => x.modelo.includes('Corolla') && noAno(x, 2010)));
});

test('modelo que parece ano continua sendo modelo', () => {
  assert.equal(buscar(dados, { texto: 'peugeot 2008' })[0].modelo, '2008');
});

test('hífen, espaço e acento não atrapalham', () => {
  const nomes = (t) => buscar(dados, { texto: t }).map((g) => g.modelo);
  for (const [a, b] of [['hr-v', 'hrv'], ['l200', 'l 200'], ['citroën c3', 'citroen c3']]) {
    assert.ok(nomes(a).length, a);
    assert.equal(nomes(a)[0], nomes(b)[0]);
  }
});

test('H1 não traz carros que só têm H11', () => {
  const r = itens({ texto: 'h1', marca: 'Honda' });
  assert.ok(r.every((x) => Object.values(x.codigos).flat().includes('H1')));
});

test('nome comercial encontra o mesmo encaixe', () => {
  assert.deepEqual(itens({ texto: '9005 honda' }), itens({ texto: 'hb3 honda' }));
});

test('posição e lâmpada filtram juntas', () => {
  const r = itens({ posicao: 'baixo', lampada: 'H7' });
  assert.ok(r.length);
  assert.ok(r.every((x) => x.codigos.baixo.includes('H7')));
});

test('só junta baixo e alto quando a lâmpada tem os dois filamentos', () => {
  assert.equal(mesmaLampada({ baixo: 'H4', alto: 'H4' }), true);
  assert.equal(mesmaLampada({ baixo: 'H7', alto: 'H7' }), false);
  assert.equal(mesmaLampada({}), false);
});

test('"new" e "novo" antes do nome não eliminam o modelo', () => {
  assert.equal(buscar(dados, { texto: 'new civic' })[0].modelo, 'Civic');
  assert.ok(buscar(dados, { texto: 'novo uno' })[0].modelo.includes('Uno'));
});

test('grafias comuns encontram o nome usado na planilha', () => {
  const casos = { tribeca: 'Tribecca', 'new beetle': 'New Beatle', apolo: 'Apollo', 'del rei': 'Del Rey', 'vera cruz': 'Veracruz', jimmy: 'Jimny', versailes: 'Versailles/ Royale' };
  for (const [busca, modelo] of Object.entries(casos)) assert.equal(buscar(dados, { texto: busca })[0]?.modelo, modelo);
});
