from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PASTA_RAW = RAIZ / "raw"
BANCO = RAIZ / "data" / "pix.duckdb"
DADOS_DASHBOARD = RAIZ / "dashboard" / "dados.js"

URL_BASE = "https://olinda.bcb.gov.br/olinda/servico"
PRIMEIRO_MES = "202011"  # lançamento do Pix

# Total do Pix por mês, dentro e fora do SPI. O parâmetro AnoMes significa
# "a partir de": com 202011 a API devolve o histórico completo em uma chamada.
URL_PIX = (
    f"{URL_BASE}/MPV_DadosAbertos/versao/v1/odata/"
    f"MeiosdePagamentosMensalDA(AnoMes=@AnoMes)"
    f"?@AnoMes='{PRIMEIRO_MES}'&$format=json"
)
