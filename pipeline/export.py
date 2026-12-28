"""Exportação: pix_meios_analitico -> dashboard/dados.js.

Um .js (e não .json) permite abrir o index.html com dois cliques: o navegador
bloqueia fetch() de arquivos locais, mas aceita <script src>.
"""

import json
from datetime import date
from pathlib import Path

import duckdb

SQL_MESES = """
SELECT
    strftime(mes, '%Y-%m') AS mes,
    valor::DOUBLE          AS valor,
    quantidade,
    ticket_medio::DOUBLE   AS ticket_medio,
    var_mensal_pct,
    var_anual_pct,
    acumulado_12m::DOUBLE  AS acumulado_12m,
    parcial
FROM pix_meios_analitico
ORDER BY mes
"""

def consultar(con: duckdb.DuckDBPyConnection, sql: str) -> list[dict]:
    cursor = con.execute(sql)
    colunas = [c[0] for c in cursor.description]
    return [dict(zip(colunas, linha)) for linha in cursor.fetchall()]


def exportar(banco: Path, destino: Path, extraido_em: date) -> None:
    with duckdb.connect(str(banco), read_only=True) as con:
        dados = {
            "extraido_em": extraido_em.isoformat(),
            "meses": consultar(con, SQL_MESES),
        }
    destino.write_text(
        "// Gerado por main.py. Não edite à mão.\n"
        f"window.PIX = {json.dumps(dados, ensure_ascii=False, indent=1)};\n",
        encoding="utf-8",
    )
