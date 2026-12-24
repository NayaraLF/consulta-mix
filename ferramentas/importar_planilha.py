#!/usr/bin/env python3
"""Gera public/data/aplicacoes.json a partir da planilha de lâmpadas.

Uso: python3 ferramentas/importar_planilha.py "caminho/da/planilha.xlsx"
Requer: pip install openpyxl

Lê a aba "Aplicação por veículo". Só corrige grafia (lista GRAFIA e espaços
sobrando); nunca completa nem troca o tipo de uma lâmpada.
"""
import json
import re
import sys
import warnings
from pathlib import Path

import openpyxl

ABA = "Aplicação por veículo"
LINHA_CABECALHO = 3
SAIDA = Path(__file__).resolve().parent.parent / "public" / "data" / "aplicacoes.json"

POSICOES = {
    "Farol baixo": "baixo",
    "Farol alto": "alto",
    "Farol de milha / neblina": "milha",
    "Meia luz": "meia_luz",
    "Seta dianteira": "seta_dianteira",
    "Seta lateral": "seta_lateral",
    "Seta traseira": "seta_traseira",
    "Lanterna traseira": "lanterna",
    "Luz de freio": "freio",
    "Ré": "re",
    "Placa": "placa",
    "Cortesia / teto": "teto",
    "Porta Luva": "porta_luvas",
    "Porta Mala": "porta_malas",
}
OUTRAS = ["Montadora", "Modelo (sua lista)", "Versão", "Tipo de bloco",
          "Ano de", "Ano até", "Posições a conferir", "Observação"]

GRAFIA = [
    (r"\bSelead\b", "Sealed"),
    (r"\bLed Integrado\b", "LED integrado"),
    (r"^Led$", "LED"),
    (r"\bP27/7WW\b", "P27/7W"),
    (r"\(Pecas Paralela\)", "(peças paralelas)"),
    (r"\bOU\b", "ou"),
    (r"\(Opcional\)", "(opcional)"),
    (r"\(AUXILIAR\)", "(auxiliar)"),
    (r"\bTORPEDO (\d+)MM\b", r"Torpedo \1 mm"),
    (r"Farol Duplo", "Farol duplo"),
    (r"\bMascara Cromado\b", "máscara cromada"),
    (r"\bMascara Negra\b", "máscara negra"),
    (r"\((COM|SEM) PROJETOR\)", lambda m: f"({m[1].lower()} projetor)"),
]


def texto(valor):
    if valor is None:
        return ""
    limpo = re.sub(r"\s+", " ", str(valor)).strip()
    for padrao, troca in GRAFIA:
        limpo = re.sub(padrao, troca, limpo)
    return limpo


def ano(valor, linha, avisos):
    if texto(valor) == "em diante":
        return None
    digitos = texto(valor)
    if re.fullmatch(r"(19|20)\d\d", digitos):
        return int(digitos)
    # Zero digitado a mais, como 20011.
    if re.fullmatch(r"200\d\d", digitos):
        corrigido = int("20" + digitos[3:])
        avisos.append(f"linha {linha}: ano {digitos} lido como {corrigido}")
        return corrigido
    raise ValueError(f"linha {linha}: ano inválido: {valor!r}")


def validada(celula):
    """Azul na coluna A = validada pela Nayara. Verde claro = aguardando."""
    cor = celula.fill.fgColor
    return celula.fill.fill_type == "solid" and cor.type == "theme" and cor.theme == 4


def a_conferir(observacao, posicoes):
    """Só o trecho após "A CONFERIR"; o resto da observação fica na planilha."""
    achado = re.search(r"A CONFERIR:?\s*(.+)", observacao)
    if achado:
        return achado[1].strip()
    return posicoes


def importar(caminho):
    warnings.simplefilter("ignore")
    aba = openpyxl.load_workbook(caminho, data_only=True)[ABA]
    coluna = {texto(c.value): i for i, c in enumerate(aba[LINHA_CABECALHO])}
    faltando = [c for c in [*POSICOES, *OUTRAS] if c not in coluna]
    if faltando:
        raise ValueError(f"colunas não encontradas na aba: {faltando}")

    registros, avisos = [], []
    for celulas in aba.iter_rows(min_row=LINHA_CABECALHO + 1):
        def ler(nome):
            return celulas[coluna[nome]].value

        if not texto(ler("Montadora")):
            continue
        linha = celulas[0].row
        de, ate = ano(ler("Ano de"), linha, avisos), ano(ler("Ano até"), linha, avisos)
        if de is None or (ate is not None and ate < de):
            raise ValueError(f"linha {linha}: período inválido: {de} a {ate}")
        registros.append({
            "linha": linha,
            "marca": texto(ler("Montadora")),
            "modelo": texto(ler("Modelo (sua lista)")),
            "versao": texto(ler("Versão")),
            "bloco": texto(ler("Tipo de bloco")),
            "de": de,
            "ate": ate,
            "lampadas": {chave: texto(ler(nome)) for nome, chave in POSICOES.items()
                         if texto(ler(nome))},
            "validada": validada(celulas[0]),
            "conferir": a_conferir(texto(ler("Observação")), texto(ler("Posições a conferir"))),
        })
    return registros, avisos


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    registros, avisos = importar(sys.argv[1])
    linhas = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in registros)
    SAIDA.write_text(f"[\n{linhas}\n]\n", encoding="utf-8")
    print(f"{len(registros)} registros, {sum(r['validada'] for r in registros)} validados -> {SAIDA}")
    for aviso in avisos:
        print("AVISO", aviso)


if __name__ == "__main__":
    main()
