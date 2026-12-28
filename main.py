"""Pipeline do Pix: API do Banco Central -> raw -> DuckDB -> dashboard.

    python main.py                 roda tudo
    python main.py --sem-extracao  reprocessa o último arquivo de raw/
"""

import argparse

from pipeline.config import BANCO, DADOS_DASHBOARD
from pipeline.export import exportar
from pipeline.extract import extrair, ultimo_raw
from pipeline.transform import transformar


def main() -> None:
    parser = argparse.ArgumentParser(description="Pipeline de dados do Pix")
    parser.add_argument(
        "--sem-extracao", action="store_true", help="usa o último arquivo de raw/"
    )
    args = parser.parse_args()

    obter = ultimo_raw if args.sem_extracao else extrair
    print(
        "[1/3] Extração pulada, usando o último arquivo de raw/"
        if args.sem_extracao
        else "[1/3] Extraindo da API do Banco Central..."
    )
    arquivo, extraido_em = obter()
    print(f"      {arquivo.name}: {arquivo.stat().st_size / 1e3:.0f} KB")

    print("[2/3] Tratando e carregando no DuckDB...")
    meses = transformar(arquivo, extraido_em, BANCO)
    print(f"      pix_meios_tratado e pix_meios_analitico: {meses} meses")

    print("[3/3] Exportando dados do dashboard...")
    exportar(BANCO, DADOS_DASHBOARD, extraido_em)
    print("Pronto. Abra dashboard/index.html no navegador.")


if __name__ == "__main__":
    main()
