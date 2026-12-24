# Consulta Mix

Site para consultar qual lâmpada vai em cada posição do carro, por modelo e ano.

## O que dá para buscar

- Modelo, ano e lâmpada na mesma linha: `corolla 2010`, `onix h4`.
- Filtros por montadora, ano, posição e tipo de lâmpada.
- Nomes comerciais do mesmo encaixe: `9005` encontra HB3, `T10` encontra W5W.

O endereço guarda a busca, então dá para salvar ou enviar o link do resultado.

## Atualizar os dados

Os dados vêm da planilha "Lâmpadas automotivas por veículo", aba "Aplicação por veículo".
Depois de alterar a planilha:

```bash
pip install openpyxl
python3 ferramentas/importar_planilha.py "caminho/da/planilha.xlsx"
npm test
```

O importador corrige só grafia e espaços. Linha azul na planilha aparece como "Validada".
Da coluna "Observação" só vai para o site o trecho depois de "A CONFERIR".

## Pastas

- `public/`: o site (`busca.js` tem as regras de busca, `app.js` a tela)
- `public/data/aplicacoes.json`: base gerada pelo importador, não editar à mão
- `ferramentas/`: importador da planilha
- `testes/`: testes da busca (`npm test`)
- `dados/antigo-rayx-permak.json`: base anterior, fora do site, porque traz
  farol baixo e farol alto trocados em boa parte dos carros

## Publicação

Hospedado na Vercel. O que entra na `main` vai para o ar.
