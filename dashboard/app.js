(() => {
  const $ = (id) => document.getElementById(id);

  if (!window.PIX || !window.PIX.meses.length) {
    $("cobertura").textContent =
      "Nenhum dado encontrado. Rode python main.py e recarregue a página.";
    document.querySelectorAll(".resumo, .filtros, .cartao").forEach((el) => (el.style.display = "none"));
    return;
  }

  // ---------- Formatação ----------
  const NOMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const COMPLETOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
    "agosto", "setembro", "outubro", "novembro", "dezembro"];

  const numero = (v, casas) =>
    v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const compacto = (v) => {
    if (v >= 1e12) return `${numero(v / 1e12, 2)} tri`;
    if (v >= 1e9) return `${numero(v / 1e9, 1)} bi`;
    return `${numero(v / 1e6, 1)} mi`;
  };
  const reais = (v) => `R$ ${compacto(v)}`;
  const porcento = (v) =>
    v === null ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${numero(Math.abs(v), 1)}%`;
  const partes = (mes) => mes.split("-").map(Number);
  const mesCurto = (mes) => {
    const [a, m] = partes(mes);
    return `${NOMES[m - 1]}/${String(a).slice(2)}`;
  };
  const mesLongo = (mes) => {
    const [a, m] = partes(mes);
    return `${COMPLETOS[m - 1]} de ${a}`;
  };

  // ---------- Resumo (sempre sobre meses fechados) ----------
  const meses = window.PIX.meses;
  const fechados = meses.filter((d) => !d.parcial);
  const ultimo = fechados[fechados.length - 1];
  const recorde = fechados.reduce((a, b) => (b.valor > a.valor ? b : a));
  const dataExtracao = window.PIX.extraido_em.split("-").reverse().join("/");

  $("cobertura").textContent =
    `De ${mesLongo(meses[0].mes)} a ${mesLongo(meses[meses.length - 1].mes)}, dados extraídos em ${dataExtracao}`;
  $("destaque-rotulo").textContent = `Valor transacionado em ${mesLongo(ultimo.mes)}`;
  $("destaque-valor").textContent = reais(ultimo.valor);
  $("destaque-variacao").textContent =
    `${porcento(ultimo.var_anual_pct)} contra um ano antes, ${porcento(ultimo.var_mensal_pct)} contra o mês anterior`;

  const indicador = (titulo, valor, nota) => {
    const div = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    const small = document.createElement("small");
    dt.textContent = titulo;
    dd.textContent = valor;
    small.textContent = nota;
    dd.append(small);
    div.append(dt, dd);
    return div;
  };
  $("indicadores").append(
    indicador("Soma de 12 meses", reais(ultimo.acumulado_12m), `até ${mesCurto(ultimo.mes)}`),
    indicador("Maior mês", reais(recorde.valor), mesCurto(recorde.mes)),
    indicador("Valor médio por Pix", `R$ ${numero(ultimo.ticket_medio, 2)}`, mesCurto(ultimo.mes)),
  );

  // ---------- Gráfico ----------
  const SVG = "http://www.w3.org/2000/svg";
  const criar = (tag, atributos, pai, texto) => {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(atributos)) el.setAttribute(k, v);
    if (texto !== undefined) el.textContent = texto;
    if (pai) pai.append(el);
    return el;
  };

  const area = $("grafico");
  const dica = $("dica");
  let visiveis = meses;
  let grupos = [];
  let ativo = -1;

  const passoRedondo = (maximo) => {
    const bruto = maximo / 5;
    const base = 10 ** Math.floor(Math.log10(bruto));
    return [1, 2, 2.5, 5, 10].map((f) => f * base).find((p) => p >= bruto);
  };

  // Coloca a dica à direita do ponto, ou à esquerda quando não cabe.
  function posicionar(caixa, alvo) {
    const cartao = caixa.parentElement.getBoundingClientRect();
    const direita = alvo.right - cartao.left + 8;
    const cabe = direita + caixa.offsetWidth < cartao.width - 8;
    const esquerda = cabe ? direita : Math.max(8, alvo.left - cartao.left - caixa.offsetWidth - 8);
    caixa.style.transform = `translate(${esquerda}px, ${alvo.top - cartao.top + 8}px)`;
  }

  // Grade e rótulos do eixo de valor.
  function eixoValor(svg, maximo, m, h, largura) {
    const passo = passoRedondo(maximo);
    const teto = Math.ceil(maximo / passo) * passo;
    const y = (v) => m.topo + h - (v / teto) * h;
    for (let v = 0; v <= teto + passo / 2; v += passo) {
      criar("line", {
        x1: m.esquerda, x2: largura - m.direita, y1: y(v), y2: y(v),
        class: v === 0 ? "linha-base" : "linha-grade",
      }, svg);
      criar("text", { x: m.esquerda - 8, y: y(v) + 4, "text-anchor": "end" }, svg,
        v === 0 ? "0" : `${numero(v / 1e12, 1)} tri`);
    }
    return y;
  }

  // O ano em janeiro nas séries longas, mês a mês nas curtas.
  function eixoTempo(svg, lista, x, faixa, altura) {
    const curto = lista.length <= 12;
    const pular = curto ? Math.ceil(46 / faixa) : 1;
    lista.forEach((d, i) => {
      const [ano, mes] = partes(d.mes);
      if (curto ? i % pular !== 0 : mes !== 1) return;
      criar("text", { x: x(i), y: altura - 8, "text-anchor": "middle" }, svg,
        curto ? mesCurto(d.mes) : String(ano));
    });
  }

  function desenhar() {
    const largura = area.clientWidth;
    const altura = largura < 600 ? 300 : 400;
    const m = { topo: 28, direita: 4, base: 28, esquerda: 60 };
    const w = largura - m.esquerda - m.direita;
    const h = altura - m.topo - m.base;

    const svg = criar("svg", { viewBox: `0 0 ${largura} ${altura}`, height: altura, "aria-hidden": "true" });
    const y = eixoValor(svg, Math.max(...visiveis.map((d) => d.valor)), m, h, largura);

    const faixa = w / visiveis.length;
    const espessura = Math.max(1, Math.min(24, faixa - 2));
    const maior = visiveis.filter((d) => !d.parcial).reduce((a, b) => (b.valor > a.valor ? b : a));

    grupos = visiveis.map((d, i) => {
      const g = criar("g", { class: "mes" }, svg);
      const centro = m.esquerda + faixa * (i + 0.5);
      const x = centro - espessura / 2;
      const topo = y(d.valor);
      const r = Math.min(4, espessura / 2, m.topo + h - topo);

      criar("rect", { x: m.esquerda + faixa * i, y: m.topo, width: faixa, height: h, class: "alvo" }, g);
      criar("path", {
        class: d.parcial ? "coluna parcial" : "coluna",
        d: `M${x},${y(0)}V${topo + r}Q${x},${topo} ${x + r},${topo}H${x + espessura - r}` +
          `Q${x + espessura},${topo} ${x + espessura},${topo + r}V${y(0)}Z`,
      }, g);
      if (d === maior) {
        const ancora = centro > largura - 80 ? "end" : "middle";
        criar("text", {
          x: ancora === "end" ? largura - m.direita : centro,
          y: topo - 8, "text-anchor": ancora, class: "valor",
        }, svg, `${mesCurto(d.mes)}: ${reais(d.valor)}`);
      }
      return g;
    });

    eixoTempo(svg, visiveis, (i) => m.esquerda + faixa * (i + 0.5), faixa, altura);

    area.replaceChildren(svg);
    esconder();
  }

  function mostrar(i) {
    if (i === ativo) return;
    grupos[ativo]?.classList.remove("ativo");
    ativo = i;
    grupos[i].classList.add("ativo");

    const d = visiveis[i];
    const linha = (texto, tag = "span") => {
      const el = document.createElement(tag);
      el.textContent = texto;
      return el;
    };
    const conteudo = [
      linha(reais(d.valor), "strong"),
      linha(mesLongo(d.mes) + (d.parcial ? ", mês em aberto" : "")),
      linha(`${compacto(d.quantidade)} de transações`),
    ];
    if (d.var_anual_pct !== null) conteudo.push(linha(`${porcento(d.var_anual_pct)} contra um ano antes`));
    dica.replaceChildren(...conteudo);
    dica.hidden = false;

    posicionar(dica, grupos[i].querySelector(".alvo").getBoundingClientRect());
  }

  function esconder() {
    grupos[ativo]?.classList.remove("ativo");
    ativo = -1;
    dica.hidden = true;
  }

  const apontar = (e) => {
    const i = grupos.indexOf(e.target.closest?.(".mes"));
    if (i >= 0) mostrar(i);
  };
  area.addEventListener("pointermove", apontar);
  area.addEventListener("pointerdown", apontar);
  area.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") esconder(); });
  area.addEventListener("blur", esconder);
  area.addEventListener("keydown", (e) => {
    const fim = visiveis.length - 1;
    const destino = {
      ArrowRight: Math.min(fim, ativo + 1),
      ArrowLeft: ativo < 0 ? fim : Math.max(0, ativo - 1),
      Home: 0,
      End: fim,
    }[e.key];
    if (e.key === "Escape") esconder();
    if (destino === undefined) return;
    e.preventDefault();
    mostrar(destino);
  });

  // ---------- Tabela ----------
  function preencherTabela() {
    $("linhas").replaceChildren(...[...visiveis].reverse().map((d) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.style.textAlign = "left";
      th.textContent = mesCurto(d.mes) + (d.parcial ? " (em aberto)" : "");
      tr.append(th);
      for (const texto of [
        reais(d.valor),
        compacto(d.quantidade),
        `R$ ${numero(d.ticket_medio, 2)}`,
        porcento(d.var_mensal_pct),
        porcento(d.var_anual_pct),
      ]) {
        const td = document.createElement("td");
        td.textContent = texto;
        tr.append(td);
      }
      return tr;
    }));
  }

  // ---------- Período ----------
  function aplicar(quantidade) {
    visiveis = quantidade ? meses.slice(-quantidade) : meses;
    const aberto = visiveis.find((d) => d.parcial);
    $("grafico-legenda").textContent = "Em reais" +
      (aberto ? `. A coluna apagada é ${mesLongo(aberto.mes)}, que ainda não fechou.` : "");
    desenhar();
    preencherTabela();
  }

  const botoes = document.querySelectorAll(".filtros button");
  botoes.forEach((botao) => botao.addEventListener("click", () => {
    botoes.forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
    aplicar(Number(botao.dataset.meses));
  }));

  let larguraAnterior = 0;
  new ResizeObserver(() => {
    if (area.clientWidth === larguraAnterior) return;
    larguraAnterior = area.clientWidth;
    desenhar();
  }).observe(area);

  aplicar(0);
})();
