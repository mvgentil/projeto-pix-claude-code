// Carregado no <head>, antes do CSS, para a página não piscar no tema errado.
// Segue o tema do sistema até a pessoa escolher um pelo botão.
(() => {
  const CHAVE = "pix-tema";
  const sistema = matchMedia("(prefers-color-scheme: dark)");

  // O navegador pode bloquear o localStorage; aí a escolha só não é lembrada.
  const ler = () => {
    try { return localStorage.getItem(CHAVE); } catch { return null; }
  };
  const salvar = (tema) => {
    try { localStorage.setItem(CHAVE, tema); } catch { /* segue sem lembrar */ }
  };

  let escolhido = ler();
  const atual = () => escolhido || (sistema.matches ? "escuro" : "claro");

  function aplicar() {
    document.documentElement.dataset.tema = atual();
    const botao = document.getElementById("botao-tema");
    if (botao) botao.textContent = atual() === "escuro" ? "Modo claro" : "Modo escuro";
  }

  aplicar();
  sistema.addEventListener("change", aplicar);
  document.addEventListener("DOMContentLoaded", () => {
    aplicar();
    document.getElementById("botao-tema").addEventListener("click", () => {
      escolhido = atual() === "escuro" ? "claro" : "escuro";
      salvar(escolhido);
      aplicar();
    });
  });
})();
