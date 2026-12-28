"""Transformação: raw/ -> DuckDB (pix_meios_tratado e pix_meios_analitico)."""

from datetime import date
from pathlib import Path

import duckdb

# A API já traz uma linha por mês, mas o valor chega em
# R$ milhões e a quantidade em milhares. Aqui tudo vira reais e unidades.
SQL_MEIOS_TRATADO = """
CREATE OR REPLACE TABLE pix_meios_tratado AS
WITH bruto AS (
    SELECT unnest(value, recursive := true)
    FROM read_json(
        $arquivo,
        format = 'unstructured',
        columns = {
            value: 'STRUCT(
                AnoMes INTEGER,
                valorPix DECIMAL(18,2),
                quantidadePix DECIMAL(18,2)
            )[]'
        }
    )
)
SELECT
    make_date(AnoMes // 100, AnoMes % 100, 1)  AS mes,
    (valorPix * 1000000)::DECIMAL(18,2)        AS valor_total,
    (quantidadePix * 1000)::BIGINT             AS quantidade_total,
    CAST($extraido_em AS DATE)                 AS extraido_em
FROM bruto
ORDER BY mes
"""

# Um registro por mês, pronto para o dashboard.
# O mês da extração ainda está em aberto: fica marcado como parcial e sem
# variações, porque compará-lo com um mês fechado mostraria uma queda falsa.
SQL_ANALITICO = """
CREATE OR REPLACE TABLE pix_meios_analitico AS
WITH mensal AS (
    SELECT
        mes,
        sum(valor_total)                       AS valor,
        sum(quantidade_total)::BIGINT          AS quantidade,
        max(extraido_em) <= last_day(mes)      AS parcial
    FROM pix_meios_tratado
    GROUP BY mes
)
SELECT
    mes,
    valor,
    quantidade,
    round(valor / nullif(quantidade, 0), 2)    AS ticket_medio,
    CASE WHEN NOT parcial THEN
        round(100.0 * (valor / lag(valor) OVER w - 1), 2)
    END                                        AS var_mensal_pct,
    CASE WHEN NOT parcial THEN
        round(100.0 * (valor / lag(valor, 12) OVER w - 1), 2)
    END                                        AS var_anual_pct,
    CASE WHEN NOT parcial AND row_number() OVER w >= 12 THEN
        sum(valor) OVER (ORDER BY mes ROWS 11 PRECEDING)
    END                                        AS acumulado_12m,
    parcial
FROM mensal
WINDOW w AS (ORDER BY mes)
ORDER BY mes
"""


def validar(con: duckdb.DuckDBPyConnection) -> None:
    """Interrompe o pipeline se o dado não fizer sentido."""

    def valor(sql: str):
        return con.execute(sql).fetchone()[0]

    if valor("SELECT count(*) FROM pix_meios_tratado") == 0:
        raise ValueError("Validação falhou: tabela tratada vazia")

    problemas = []
    if valor(
        "SELECT count(*) FROM pix_meios_tratado "
        "WHERE mes IS NULL OR valor_total IS NULL OR quantidade_total IS NULL"
    ):
        problemas.append("registros sem mês, valor ou quantidade")
    if valor("SELECT count(*) FROM pix_meios_tratado WHERE valor_total < 0"):
        problemas.append("valores negativos")
    if valor("SELECT count(*) - count(DISTINCT mes) FROM pix_meios_tratado"):
        problemas.append("mês repetido")
    if valor("SELECT min(mes) <> DATE '2020-11-01' FROM pix_meios_analitico"):
        problemas.append("histórico não começa em nov/2020")
    if valor(
        "SELECT date_diff('month', min(mes), max(mes)) + 1 <> count(*) "
        "FROM pix_meios_analitico"
    ):
        problemas.append("há meses faltando na série")
    if problemas:
        raise ValueError("Validação falhou: " + "; ".join(problemas))


def transformar(arquivo_raw: Path, extraido_em: date, banco: Path) -> int:
    """Recria as duas tabelas e devolve a quantidade de meses."""
    banco.parent.mkdir(parents=True, exist_ok=True)

    with duckdb.connect(str(banco)) as con:
        con.execute("BEGIN")
        try:
            con.execute(
                SQL_MEIOS_TRATADO,
                {"arquivo": str(arquivo_raw), "extraido_em": extraido_em},
            )
            con.execute(SQL_ANALITICO)
            validar(con)
            con.execute("COMMIT")
        except Exception:
            con.execute("ROLLBACK")  # mantém a última versão boa das tabelas
            raise
        return con.execute("SELECT count(*) FROM pix_meios_analitico").fetchone()[0]
