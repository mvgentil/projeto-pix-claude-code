"""Extração: API do Banco Central -> pasta raw/ (resposta salva sem alteração)."""

import time
from datetime import date
from pathlib import Path

import requests

from .config import PASTA_RAW, URL_PIX

TENTATIVAS = 4
PREFIXO = "pix_meios_"


def baixar(url: str, destino: Path) -> None:
    """Baixa para um .tmp e só renomeia no fim, para nunca deixar raw pela metade."""
    temporario = destino.with_suffix(".tmp")
    with requests.get(url, stream=True, timeout=(15, 180)) as resposta:
        resposta.raise_for_status()
        with temporario.open("wb") as arquivo:
            for bloco in resposta.iter_content(chunk_size=1024 * 1024):
                arquivo.write(bloco)

    # A API às vezes responde 200 com uma mensagem de erro no corpo.
    with temporario.open("rb") as arquivo:
        inicio = arquivo.read(500)
        arquivo.seek(-20, 2)
        fim = arquivo.read()
    if b'"value":[{' not in inicio or not fim.rstrip().endswith(b"]}"):
        raise ValueError(f"Resposta inesperada da API: {inicio[:200]!r}")

    temporario.replace(destino)


def extrair() -> tuple[Path, date]:
    PASTA_RAW.mkdir(parents=True, exist_ok=True)
    hoje = date.today()
    destino = PASTA_RAW / f"{PREFIXO}{hoje:%Y-%m-%d}.json"

    for tentativa in range(1, TENTATIVAS + 1):
        try:
            baixar(URL_PIX, destino)
            return destino, hoje
        except (requests.RequestException, ValueError, OSError) as erro:
            if tentativa == TENTATIVAS:
                raise
            espera = 5 * 2 ** (tentativa - 1)
            print(f"  tentativa {tentativa} falhou ({erro}); nova tentativa em {espera}s")
            time.sleep(espera)
    raise AssertionError("inalcançável")


def ultimo_raw() -> tuple[Path, date]:
    """Último arquivo já baixado e a data da extração."""
    arquivos = sorted(PASTA_RAW.glob(f"{PREFIXO}*.json"))
    if not arquivos:
        raise SystemExit(f"Nenhum {PREFIXO}*.json em raw/. Rode sem --sem-extracao.")
    return arquivos[-1], date.fromisoformat(arquivos[-1].stem.removeprefix(PREFIXO))
