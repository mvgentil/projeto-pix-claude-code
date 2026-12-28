# Pix mês a mês

Pipeline que busca o valor transacionado no Pix na API do Banco Central, trata os
dados no DuckDB e mostra o histórico em um dashboard HTML.

```
API do BCB  ->  raw/*.json  ->  DuckDB (tratado -> analítico)  ->  dashboard/
 extract.py                    transform.py                  export.py
```

## Como rodar

Você precisa do [Python](https://www.python.org/downloads/) 3.10 ou mais novo e de
internet para acessar a API. Não é preciso ter chave nem cadastro no Banco Central.

Baixe o projeto, abra um terminal na pasta dele (a que contém o `main.py`) e siga os
passos do seu sistema.

### Windows (PowerShell)

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python main.py
start dashboard\index.html
```

### Linux e macOS

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python main.py
```

Depois abra o arquivo `dashboard/index.html` no navegador.

### Nas próximas vezes

O ambiente virtual só é criado uma vez. Para atualizar os dados, ative o ambiente,
rode `python main.py` e recarregue a página. Para sair do ambiente, use `deactivate`.

Para refazer o tratamento sem chamar a API, a partir do último arquivo já baixado:

```
python main.py --sem-extracao
```

### Se algo der errado

- **"a execução de scripts foi desabilitada neste sistema" (Windows):** o PowerShell
  bloqueou a ativação. Pule esse passo e chame o Python do ambiente diretamente:
  `.venv\Scripts\python -m pip install -r requirements.txt` e depois
  `.venv\Scripts\python main.py`.
- **"python não é reconhecido" (Windows):** reinstale o Python marcando a opção
  "Add python.exe to PATH" e abra um terminal novo.
- **`ensurepip is not available` (Debian e Ubuntu):** rode `sudo apt install python3-venv`.
- **`ModuleNotFoundError`:** o ambiente virtual não está ativo ou falta instalar o
  `requirements.txt`.
- **Erro de conexão ou "tentativa falhou":** a API do Banco Central às vezes fica fora
  do ar. O programa tenta 4 vezes; se não der, rode de novo mais tarde.

## Estrutura

```
main.py              roda o pipeline inteiro
pipeline/
  config.py          caminhos e endereço da API
  extract.py         API -> raw/
  transform.py       raw/ -> DuckDB, com validação
  export.py          DuckDB -> dashboard/dados.js
dashboard/           página HTML, CSS e JavaScript, sem dependências
raw/                 respostas da API (criada ao rodar)
data/pix.duckdb      banco de dados (criado ao rodar)
```

## Dados

- **Endpoint:** [`MeiosdePagamentosMensalDA`](https://olinda.bcb.gov.br/olinda/servico/MPV_DadosAbertos/versao/v1/documentacao),
  uma linha por mês desde novembro de 2020. Mede o Pix liquidado dentro e fora do SPI,
  incluindo devoluções. Cada mês sai a partir do dia 17 do mês seguinte.
- **`pix_meios_tratado`:** os dados convertidos para reais e unidades. A API envia
  R$ milhões e milhares de transações.
- **`pix_meios_analitico`:** uma linha por mês, com valor, quantidade, valor médio,
  variação mensal e anual e soma de 12 meses.

## Cuidados na leitura

- O Pix liquidado fora do SPI pode ser revisado pelo Banco Central depois de publicado.
- Se a API trouxer o mês corrente, ele é marcado como parcial e fica sem variações.
- Novembro de 2020 é incompleto: o Pix começou naquele mês.
- Os valores são nominais, sem correção pela inflação.
