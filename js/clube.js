// Zalli · aba Zalli Club: planos, benefícios e as contas do clube.
// Etanol x Gasolina usa o consumo real da Garagem e os preços reais da aba Postos (menor preço recente em até 5 km).
// Nomes dos planos, preços e cashback são os exemplos do design: nada é cobrado nesta prévia.
import { consumo, etanolXGasolina, montarPostos, ultimaQueda, brl } from './regras.js';
import { esc, abrirModal } from './util.js';

const PLANOS = {
  essencial: { nome: 'Essencial', preco: 7.9, cb: 0.1, linha: 'R$ 0,10 de volta por litro' },
  completo: { nome: 'Completo', preco: 12.9, cb: 0.2, linha: 'R$ 0,20 por litro e descontos em serviços' },
};
const st = { plano: 'completo', etCentavos: null, litros: 50, tanques: 4 };
let ctx, raiz;

export function montar(el, c, aoMudar) { ctx = c; raiz = el; aoMudar(() => { if (!raiz.hidden) render(); }); render(); }
export function aoMostrar() { render(); }

function menorPreco(comb) {
  if (!ctx.dados) return null;
  const r = montarPostos({ postos: ctx.dados.postos, combustivel: comb, raioKm: 5, origem: ctx.origem, ordem: 'pa', hoje: ctx.hoje });
  return r.min;
}

function render() {
  const plano = PLANOS[st.plano], completo = st.plano === 'completo';
  const cons = consumo(ctx.usuario.abastecimentos);
  const real = cons.gasolina && cons.etanol;
  // Sem os dois consumos medidos, a conta usa a regra dos 70% (etanol rende cerca de 70% da gasolina).
  const kmlG = real ? cons.gasolina.kml : 10, kmlE = real ? cons.etanol.kml : 7;
  const pG = menorPreco('gc'), pE0 = menorPreco('et');
  const pE = st.etCentavos != null ? st.etCentavos / 100 : pE0;
  const temPrecos = pG != null && pE != null;
  let blocos = '', veredito = 'Ainda não há preços recentes de gasolina e etanol perto de você.';
  if (temPrecos) {
    const r = etanolXGasolina({ kmlEtanol: kmlE, kmlGasolina: kmlG, precoEtanol: pE, precoGasolina: pG });
    const bloco = (nome, ganha, custo, preco, kml) => `<div class="bloco-comb${ganha ? ' on' : ''}"><span style="display:flex;align-items:center;justify-content:space-between;min-height:18px"><span style="font-size:13px;line-height:18px;font-weight:600">${nome}</span>${ganha ? '<span class="selo">COMPENSA</span>' : ''}</span>
      <span class="tn" style="display:flex;align-items:baseline;gap:3px"><span class="mu">R$</span><span style="font-size:24px;line-height:28px;font-weight:600;letter-spacing:-.02em">${brl(custo)}</span></span>
      <span class="mu tn">a cada 100 km</span><span class="mu tn">R$ ${brl(preco)}/L · ${brl(kml, 1)} km/L</span></div>`;
    blocos = bloco('Etanol', r.etanolCompensa, r.custoE, pE, kmlE) + bloco('Gasolina', !r.etanolCompensa, r.custoG, pG, kmlG);
    veredito = r.etanolCompensa
      ? `Etanol sai R$ ${brl(r.diferenca)} mais barato a cada 100 km. Compensa até R$ ${brl(r.limiteEtanol)} por litro.`
      : `Gasolina sai R$ ${brl(r.diferenca)} mais barata a cada 100 km. Etanol só compensa até R$ ${brl(r.limiteEtanol)} por litro.`;
  }
  const origemConsumo = real ? 'Consumo medido na sua garagem.' : 'Sem consumo medido ainda: a conta usa a regra dos 70%. Registre tanques cheios na Garagem.';

  const queda = ctx.dados ? ultimaQueda(ctx.dados.postos, 'gc') : null;
  const alerta = queda
    ? `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--fundo)">
        <span aria-hidden="true" style="flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--enfase);color:#FFF"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7l6 6 3.5-3.5L20 16"/><path d="M20 11v5h-5"/></svg></span>
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1px"><span style="font-size:13px;line-height:18px;font-weight:600">${esc(queda.posto.nome)} baixou a gasolina</span>
        <span class="tn" style="font-size:12.5px;line-height:17px;color:var(--sec)">De R$ ${brl(queda.de)} para R$ ${brl(queda.para)} · ANP</span></div>
        <span class="tn" style="flex:none;font-size:13px;line-height:18px;font-weight:700">− R$ ${brl(queda.de - queda.para)}</span></div>`
    : '';

  const porTanque = st.litros * plano.cb, pagaNo = Math.ceil(plano.preco / porTanque - 1e-9), sobra = st.tanques * porTanque - plano.preco, pago = pagaNo <= st.tanques;
  const barras = Array.from({ length: st.tanques }, (_, i) => {
    const ganho = Math.min(Math.max((i + 1) * porTanque - plano.preco, 0), porTanque);
    return `<span style="flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px"><span style="position:relative;display:block;width:100%;height:44px;border-radius:10px;overflow:hidden;background:var(--neutro);border:1px solid var(--linha-campo)"><span style="position:absolute;left:0;right:0;bottom:0;height:${Math.round((ganho / porTanque) * 100)}%;background:var(--enfase)"></span></span><span class="tn" style="font-size:11px;line-height:14px;font-weight:600;color:var(--apoio)">${i + 1}º</span></span>`;
  }).join('');

  const etMin = 250, etMax = 650;
  raiz.innerHTML = `<main class="rolagem ns">
    <header class="cab-tela" style="padding-bottom:4px"><span class="sobrelinha">ZALLI · LONDRINA</span><h1 class="dx titulo-tela">Zalli Club</h1>
      <p style="margin:4px 0 0;font-size:13.5px;line-height:19px;color:var(--sec)">O clube de descontos de quem abastece com o Zalli.</p></header>
    <div class="grade2" role="group" aria-label="Planos">${Object.entries(PLANOS).map(([id, p]) => `<button type="button" class="plano${id === st.plano ? ' on' : ''}" data-p="${id}" aria-pressed="${id === st.plano}">
      <span style="display:flex;align-items:center;justify-content:space-between;width:100%"><span class="dx" style="font-size:14px;line-height:18px;font-weight:600">${p.nome}</span><span class="radio" aria-hidden="true"><i></i></span></span>
      <span class="tn" style="display:flex;align-items:baseline;gap:3px"><span class="mu" style="font-size:13px;font-weight:500">R$</span><span style="font-size:32px;line-height:34px;font-weight:600;letter-spacing:-.03em">${brl(p.preco)}</span><span class="mu" style="font-size:13px;font-weight:500">/mês</span></span>
      <span class="mu tn" style="font-size:12.5px;line-height:17px">${p.linha}</span></button>`).join('')}</div>
    <h2 class="dx" style="margin:10px 4px 0;font-size:17px;line-height:22px;font-weight:600">Benefícios do ${plano.nome}</h2>
    <article class="cartao beneficio"><div class="t"><span class="ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2.5h-15z"/><path d="M10 21a2 2 0 0 0 4 0"/></svg></span>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><h3>Alerta de queda de preço</h3><p>Nos postos da sua rota diária.</p></div></div>${alerta}</article>
    <article class="cartao beneficio" style="flex-direction:row;align-items:center"><span class="ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5c3 3.6 5.5 6.7 5.5 10a5.5 5.5 0 0 1-11 0c0-3.3 2.5-6.4 5.5-10z"/></svg></span>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><h3>Cashback por litro</h3><p>Em postos parceiros.</p></div>
      <span class="tn" style="flex:none;display:flex;align-items:baseline;gap:3px"><span style="font-size:12px;font-weight:500;color:var(--apoio)">R$</span><span style="font-size:26px;line-height:28px;font-weight:600;letter-spacing:-.02em">${brl(plano.cb)}</span><span style="font-size:12px;font-weight:500;color:var(--apoio)">/L</span></span></article>
    <article class="cartao beneficio"><div class="t"><span class="ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-3-3"/><path d="M20 16H6l3 3"/></svg></span>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><h3>Etanol × Gasolina automático</h3><p>Consumo da sua garagem × preços do dia.</p></div></div>
      ${temPrecos ? `<div class="grade2" style="gap:8px">${blocos}</div>
      <div style="display:flex;flex-direction:column"><div style="display:flex;align-items:baseline;justify-content:space-between"><label for="c-et" style="font-size:12.5px;line-height:17px;font-weight:600;color:var(--sec-forte)">Simule o preço do etanol</label><span class="tn" style="font-size:13px;line-height:18px;font-weight:600">R$ ${brl(pE)}</span></div>
        <input id="c-et" type="range" min="${etMin}" max="${etMax}" step="1" value="${Math.round(pE * 100)}"></div>` : ''}
      <p class="tn" style="margin:0;font-size:12.5px;line-height:17px;color:var(--sec)">${esc(veredito)}</p>
      <p style="margin:0;font-size:12px;line-height:16px;color:var(--apoio)">${esc(origemConsumo)} Preços: menor preço recente em até 5 km.</p></article>
    <article class="cartao beneficio${completo ? '' : ' tracejado'}"><div class="t"><span class="ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></span>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><h3>Serviços automotivos</h3><p>${completo ? 'Descontos em parceiros de Londrina.' : 'Disponível no plano Completo.'}</p></div></div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;color:${completo ? 'var(--enfase)' : 'var(--apoio)'}">
        ${[['Troca de óleo', '<path d="M12 3.5c3 3.6 5.5 6.7 5.5 10a5.5 5.5 0 0 1-11 0c0-3.3 2.5-6.4 5.5-10z"/>'], ['Lava-rápido', '<circle cx="8" cy="9" r="3.2"/><circle cx="16.8" cy="7.2" r="2"/><circle cx="14.5" cy="16" r="3.8"/>'], ['Alinhamento', '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="2.4"/><path d="M12 3.8v5.8M12 14.4v5.8"/>']].map(([n, i]) => `<span style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 4px 10px;border-radius:14px;background:var(--neutro);font-size:12px;line-height:16px;font-weight:600;text-align:center"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${i}</svg><span>${n}</span></span>`).join('')}</div></article>
    <article class="cartao beneficio"><div class="t"><span class="ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 13.5l3.5-4.5"/><circle cx="12" cy="13.5" r="1.3"/></svg></span>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><h3>Simulador de retorno</h3><p>Em quantos tanques o ${plano.nome} se paga.</p></div></div>
      <div style="display:flex;flex-direction:column"><div style="display:flex;align-items:baseline;justify-content:space-between"><label for="c-l" style="font-size:12.5px;line-height:17px;font-weight:600;color:var(--sec-forte)">Litros por tanque</label><span class="tn" style="font-size:13px;line-height:18px;font-weight:600">${st.litros} L</span></div>
        <input id="c-l" type="range" min="30" max="70" step="1" value="${st.litros}"></div>
      <div style="display:flex;align-items:center;justify-content:space-between"><span id="c-t" style="font-size:12.5px;line-height:17px;font-weight:600;color:var(--sec-forte)">Tanques por mês</span>
        <div role="group" aria-labelledby="c-t" style="display:flex;align-items:center;gap:6px"><button type="button" class="redondo" id="c-menos" aria-label="Menos um tanque" ${st.tanques <= 1 ? 'disabled' : ''}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg></button>
        <span class="tn" style="min-width:28px;text-align:center;font-size:20px;line-height:26px;font-weight:600">${st.tanques}</span>
        <button type="button" class="redondo" id="c-mais" aria-label="Mais um tanque" ${st.tanques >= 8 ? 'disabled' : ''}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div></div>
      <div style="display:flex;flex-direction:column;gap:8px"><span class="tn" style="font-size:12.5px;line-height:17px;color:var(--sec)">${st.litros} L × R$ ${brl(plano.cb)} = R$ ${brl(porTanque)} de cashback por tanque</span>
        <div aria-hidden="true" style="display:flex;gap:6px">${barras}</div>
        <div style="display:flex;align-items:center;gap:14px;font-size:12px;line-height:16px;color:var(--sec)"><span style="display:flex;align-items:center;gap:6px"><span aria-hidden="true" style="width:10px;height:10px;border-radius:3px;background:var(--neutro);border:1px solid var(--linha-campo)"></span>paga o plano</span><span style="display:flex;align-items:center;gap:6px"><span aria-hidden="true" style="width:10px;height:10px;border-radius:3px;background:var(--enfase)"></span>sobra para você</span></div></div>
      <div aria-live="polite" style="display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:14px;background:var(--fundo)"><span class="dx" style="font-size:16px;line-height:22px;font-weight:600">${pago ? `Se paga no ${pagaNo}º tanque` : 'Ainda não se paga'}</span>
        <span class="tn" style="font-size:13px;line-height:18px;color:var(--sec-forte)">${pago ? `Sobram R$ ${brl(sobra)} no mês com ${st.tanques} ${st.tanques === 1 ? 'tanque' : 'tanques'}.` : `Faltam R$ ${brl(-sobra)}. Com ${pagaNo} tanques no mês já se paga.`}</span></div>
      <p style="margin:0;font-size:12px;line-height:16px;color:var(--apoio)">Considera só o cashback por litro em postos parceiros. Valores de exemplo.</p></article>
    <button type="button" class="btn-principal" id="c-assinar" style="margin-top:4px">Assinar ${plano.nome} · R$ ${brl(plano.preco)}/mês</button>
  </main>`;
  const rol = raiz.querySelector('.rolagem'), y = render.y || 0;
  rol.scrollTop = y; rol.onscroll = () => { render.y = rol.scrollTop; };
  raiz.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { st.plano = b.dataset.p; render(); });
  const et = raiz.querySelector('#c-et'); if (et) et.oninput = () => { st.etCentavos = Number(et.value); render(); raiz.querySelector('#c-et')?.focus(); };
  raiz.querySelector('#c-l').oninput = e => { st.litros = Number(e.target.value); render(); raiz.querySelector('#c-l')?.focus(); };
  raiz.querySelector('#c-menos').onclick = () => { st.tanques = Math.max(1, st.tanques - 1); render(); };
  raiz.querySelector('#c-mais').onclick = () => { st.tanques = Math.min(8, st.tanques + 1); render(); };
  raiz.querySelector('#c-assinar').onclick = () => {
    const { caixa, fechar } = abrirModal(`Zalli Club ${plano.nome}`, `<p style="margin:0;font-size:14px;line-height:20px;color:var(--sec-forte)">As assinaturas abrem quando o Zalli chegar à App Store e à Play Store. Nesta prévia nada é cobrado.</p><button type="button" class="btn-principal" id="m-ok">Entendi</button>`);
    caixa.querySelector('#m-ok').onclick = fechar;
  };
}
