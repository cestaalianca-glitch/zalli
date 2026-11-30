// Zalli · aba Postos: mapa cinza real (OpenFreeMap), pinos de preço, filtros de combustível e raio,
// ordenação e a folha com a lista. Preços: ANP + os abastecimentos que o próprio usuário registrou.
import { COMBUSTIVEIS, ORDENS, montarPostos, resumoLista, brl, textoIdade, idadeDias } from './regras.js';
import { esc, ICONES, toast } from './util.js';

const ESTILO = 'https://tiles.openfreemap.org/styles/positron';
const RAIOS = [2, 5, 10];
const st = { comb: 'gc', raio: 5, ordem: 'pa', menu: false, aberta: false, sel: null };
let ctx, raiz, mapa, marcEu = null, marcadores = [], ultimoEnquadre = '';

export function montar(el, c, aoMudar) {
  ctx = c; raiz = el;
  try { const s = JSON.parse(localStorage.getItem('zalli.postos') || '{}'); Object.assign(st, { comb: s.comb || st.comb, raio: s.raio || st.raio, ordem: s.ordem || st.ordem }); } catch (_) {}
  raiz.innerHTML = `<div id="mapa" role="img" aria-label="Mapa de Londrina com os postos"></div>
    <div class="veu" aria-hidden="true"></div>
    <header class="cab-postos"><div><span class="sobrelinha">ZALLI · LONDRINA</span><h1 class="dx titulo-tela">Postos</h1></div>
      <button type="button" class="btn-mira" id="p-mira" aria-label="Centralizar na minha localização"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg></button></header>
    <div class="linha-comb ns" role="group" aria-label="Tipo de combustível" id="p-comb"></div>
    <div class="linha-filtros"><div class="capsula" role="group" aria-label="Distância máxima" id="p-raio"></div>
      <button type="button" class="toque" id="p-ordem" aria-haspopup="true"><span class="pilula pil-ordem"></span></button></div>
    <section class="folha" aria-label="Postos próximos" id="p-folha">
      <button type="button" class="folha-cab" id="p-folha-cab"><span class="alca" aria-hidden="true"></span>
        <span class="l"><span class="t"><span class="dx" id="p-conta" style="font-size:17px;line-height:22px;font-weight:600">Carregando postos…</span><span class="resumo tn" id="p-resumo">&nbsp;</span></span>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#63636B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg></span></button>
      <div class="lista ns" id="p-lista"></div>
    </section>
    <div id="p-menu"></div>`;
  raiz.querySelector('#p-mira').onclick = () => { st.sel = null; st.aberta = false; ctx.pedirLocalizacao(true); ultimoEnquadre = ''; render(); };
  raiz.querySelector('#p-folha-cab').onclick = () => { st.aberta = !st.aberta; st.menu = false; render(); };
  raiz.querySelector('#p-ordem').onclick = () => { st.menu = !st.menu; render(); };
  iniciarMapa();
  aoMudar(() => render());
  render();
}

export function aoMostrar() { mapa?.resize(); render(); }

function guardar() { try { localStorage.setItem('zalli.postos', JSON.stringify({ comb: st.comb, raio: st.raio, ordem: st.ordem })); } catch (_) {} }

// ---------- mapa ----------
function cinza(cor) { // converte cores simples do estilo para tons de cinza (o design é monocromático)
  if (typeof cor !== 'string') return cor;
  let r, g, b, a = null, m;
  if ((m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(cor))) {
    const h = m[1].length === 3 ? m[1].split('').map(x => x + x).join('') : m[1];
    [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  } else if ((m = /^rgba?\(([^)]+)\)$/i.exec(cor))) {
    const p = m[1].split(',').map(s => parseFloat(s)); [r, g, b] = p; a = p[3] ?? null;
  } else if ((m = /^hsla?\(([^)]+)\)$/i.exec(cor))) {
    const p = m[1].split(',').map(s => parseFloat(s)); const l = p[2] / 100; const v = Math.round(l * 255); r = g = b = v; a = p[3] ?? null;
  } else return cor;
  const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  return a == null ? `rgb(${y},${y},${y})` : `rgba(${y},${y},${y},${a})`;
}
function iniciarMapa() {
  if (!window.maplibregl) return;
  mapa = new maplibregl.Map({
    container: raiz.querySelector('#mapa'), style: ESTILO, center: [ctx.origem.lng, ctx.origem.lat], zoom: 12.6,
    attributionControl: { compact: true }, pitchWithRotate: false, dragRotate: false, touchPitch: false, fadeDuration: 0,
  });
  mapa.touchZoomRotate.disableRotation();
  mapa.on('style.load', () => {
    for (const camada of mapa.getStyle().layers) {
      for (const prop of ['background-color', 'fill-color', 'line-color', 'text-color', 'text-halo-color', 'fill-outline-color']) {
        let v; try { v = mapa.getPaintProperty(camada.id, prop); } catch (_) { continue; }
        if (typeof v === 'string') try { mapa.setPaintProperty(camada.id, prop, cinza(v)); } catch (_) {}
      }
    }
  });
  mapa.on('error', () => {}); // sem internet: o fundo cinza fica e a lista continua funcionando
}

function enquadrar() {
  if (!mapa) return;
  const chave = `${ctx.origem.lat},${ctx.origem.lng},${st.raio}`;
  if (chave === ultimoEnquadre) return;
  ultimoEnquadre = chave;
  const dLat = st.raio / 111, dLng = st.raio / (111 * Math.cos((ctx.origem.lat * Math.PI) / 180));
  const alto = raiz.clientHeight;
  mapa.fitBounds([[ctx.origem.lng - dLng, ctx.origem.lat - dLat], [ctx.origem.lng + dLng, ctx.origem.lat + dLat]], {
    padding: { top: Math.min(200, alto * 0.25), bottom: Math.min(300, alto * 0.38), left: 24, right: 24 }, duration: 450,
  });
}

function desenharPinos(res) {
  if (!mapa) return;
  for (const m of marcadores) m.remove();
  marcadores = [];
  if (!marcEu) { const e = document.createElement('div'); e.className = 'eu'; e.setAttribute('aria-hidden', 'true'); marcEu = new maplibregl.Marker({ element: e }).setLngLat([ctx.origem.lng, ctx.origem.lat]).addTo(mapa); }
  marcEu.setLngLat([ctx.origem.lng, ctx.origem.lat]);
  marcEu.getElement().hidden = ctx.local !== 'ok';
  const ordenados = res.visiveis.slice().sort((a, b) => (a.id === st.sel) - (b.id === st.sel) || (a.id === res.menor) - (b.id === res.menor));
  for (const p of ordenados) {
    const b = document.createElement('button');
    b.type = 'button';
    const normal = p.estado === 'normal';
    b.className = 'pino' + (p.id === res.menor ? ' menor' : '') + (p.id === st.sel ? ' sel' : '');
    b.setAttribute('aria-pressed', String(p.id === st.sel));
    b.setAttribute('aria-label', p.nome + (normal ? `, R$ ${brl(p.preco.v)} por litro` : ', sem preço recente'));
    b.innerHTML = normal ? `<span class="preco tn">${brl(p.preco.v)}</span><span class="ponto"></span>` : '<span class="circulo"></span>';
    b.onclick = ev => { ev.stopPropagation(); selecionar(p); };
    marcadores.push(new maplibregl.Marker({ element: b, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(mapa));
  }
}

function selecionar(p) {
  st.sel = st.sel === p.id ? null : p.id;
  st.aberta = false; st.menu = false;
  if (st.sel && mapa) mapa.easeTo({ center: [p.lng, p.lat], duration: 400 });
  render();
  raiz.querySelector('#p-lista').scrollTop = 0;
}

// ---------- dados: ANP + preços dos abastecimentos do usuário ----------
function postosComMeusPrecos() {
  const meus = {};
  for (const a of ctx.usuario.abastecimentos) {
    if (!a.postoId || !(a.litros > 0)) continue;
    (meus[a.postoId] ||= {})[a.combustivel] ||= [];
    meus[a.postoId][a.combustivel].push({ v: Math.round((a.valor / a.litros) * 100) / 100, d: a.data, fonte: 'Você' });
  }
  return ctx.dados.postos.map(p => {
    if (!meus[p.id]) return p;
    const precos = { ...p.precos };
    for (const [c, lista] of Object.entries(meus[p.id])) precos[c] = [...lista, ...(precos[c] || [])].sort((a, b) => b.d.localeCompare(a.d) || (a.fonte === 'Você' ? -1 : 1));
    return { ...p, precos, vende: p.vende.includes('ga') || !meus[p.id].ga ? p.vende : [...p.vende, 'ga'] };
  });
}

// ---------- tela ----------
function render() {
  if (!raiz || raiz.hidden && mapa) { /* atualiza mesmo escondida para o mapa já estar certo */ }
  const nomeComb = COMBUSTIVEIS.find(c => c[0] === st.comb)[1];
  raiz.querySelector('#p-comb').innerHTML = COMBUSTIVEIS.map(([id, nome]) =>
    `<button type="button" class="toque" data-c="${id}" aria-pressed="${id === st.comb}"><span class="pilula${id === st.comb ? ' on' : ''}">${esc(nome)}</span></button>`).join('');
  raiz.querySelectorAll('#p-comb [data-c]').forEach(b => b.onclick = () => { st.comb = b.dataset.c; st.menu = false; guardar(); render(); });
  raiz.querySelector('#p-raio').innerHTML = RAIOS.map(r =>
    `<button type="button" class="toque${r === st.raio ? ' on' : ''}" data-r="${r}" aria-pressed="${r === st.raio}"><span class="tn">${r} km</span></button>`).join('');
  raiz.querySelectorAll('#p-raio [data-r]').forEach(b => b.onclick = () => mudarRaio(Number(b.dataset.r)));
  const ord = raiz.querySelector('#p-ordem');
  ord.setAttribute('aria-expanded', String(st.menu));
  ord.querySelector('.pilula').innerHTML = `<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/></svg><span>${esc(ORDENS.find(o => o[0] === st.ordem)[1])}</span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;
  const menu = raiz.querySelector('#p-menu');
  menu.innerHTML = st.menu ? `<button type="button" class="fecha-menu" aria-label="Fechar ordenação"></button><div class="menu-ordem" role="group" aria-label="Ordenar por">${ORDENS.map(([id, n]) => `<button type="button" data-o="${id}" class="${id === st.ordem ? 'on' : ''}" aria-pressed="${id === st.ordem}"><span>${esc(n)}</span>${ICONES.visto}</button>`).join('')}</div>` : '';
  if (st.menu) {
    menu.querySelector('.fecha-menu').onclick = () => { st.menu = false; render(); };
    menu.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { st.ordem = b.dataset.o; st.menu = false; guardar(); render(); });
  }
  const folha = raiz.querySelector('#p-folha');
  folha.classList.toggle('aberta', st.aberta);
  raiz.querySelector('#p-folha-cab').setAttribute('aria-expanded', String(st.aberta));
  raiz.querySelector('#p-folha-cab').setAttribute('aria-label', st.aberta ? 'Recolher lista de postos' : 'Expandir lista de postos');

  const lista = raiz.querySelector('#p-lista');
  if (ctx.erroDados) { raiz.querySelector('#p-conta').textContent = 'Postos indisponíveis'; raiz.querySelector('#p-resumo').textContent = ''; lista.innerHTML = `<div class="vazio"><b>Sem dados de postos</b>${esc(ctx.erroDados)}</div>`; return; }
  if (!ctx.dados) { lista.innerHTML = '<div class="esqueleto" style="height:74px"></div><div class="esqueleto" style="height:74px"></div><div class="esqueleto" style="height:74px"></div>'; return; }

  const res = montarPostos({ postos: postosComMeusPrecos(), combustivel: st.comb, raioKm: st.raio, origem: ctx.origem, ordem: st.ordem, hoje: ctx.hoje, selecionado: st.sel });
  if (st.sel && !res.visiveis.some(p => p.id === st.sel)) st.sel = null;
  const n = res.visiveis.length;
  raiz.querySelector('#p-conta').textContent = `${n} ${n === 1 ? 'posto' : 'postos'} em até ${st.raio} km`;
  raiz.querySelector('#p-resumo').textContent = resumoLista(nomeComb, res.min, res.max);

  const linhas = [];
  linhas.push(...avisosDeEstado());
  if (!n) {
    const maior = RAIOS.find(r => r > st.raio);
    linhas.push(`<div class="vazio"><b>Nenhum posto com ${esc(nomeComb.toLowerCase())} em até ${st.raio} km</b>${maior ? `Aumente o raio para ver mais postos.<button type="button" class="btn-discreto" data-raio="${maior}">Ver em até ${maior} km</button>` : 'Tente outro combustível.'}</div>`);
  }
  for (const p of res.lista) linhas.push(cartao(p, res.menor));
  const f = ctx.dados.fontes;
  linhas.push(`<p class="fontes">Preços: ANP (pesquisa semanal por amostra, coleta até ${esc(f.precos.slice(-10).split('-').reverse().join('/'))}) e os seus abastecimentos. ${ctx.dados.sem_localizacao} postos de Londrina não têm localização na ANP e não aparecem no mapa. Mapa: OpenFreeMap © OpenMapTiles, dados © OpenStreetMap.</p>`);
  lista.innerHTML = linhas.join('');
  lista.querySelectorAll('[data-id]').forEach(b => b.onclick = () => selecionar(res.visiveis.find(p => p.id === b.dataset.id)));
  lista.querySelectorAll('[data-aviso]').forEach(b => b.onclick = ev => { ev.stopPropagation(); alternarAviso(b.dataset.aviso); });
  lista.querySelectorAll('[data-raio]').forEach(b => b.onclick = () => mudarRaio(Number(b.dataset.raio)));
  lista.querySelectorAll('[data-permitir]').forEach(b => b.onclick = () => {
    ctx.pedirLocalizacao(true);
    if (ctx.local === 'negado') toast('Se o pedido não aparecer, permita a localização em Ajustes › Safari › Localização.', 5000);
  });
  enquadrar();
  desenharPinos(res);
}

function mudarRaio(r) { st.raio = r; st.menu = false; if (st.sel) st.sel = null; guardar(); render(); }

function avisosDeEstado() {
  const a = [];
  if (!ctx.online) a.push(`<div class="aviso-linha"><span><b>Sem internet.</b> Mostrando os preços salvos neste celular.</span></div>`);
  if (ctx.local === 'negado') a.push(`<div class="aviso-linha"><span><b>Sem localização.</b> Distâncias a partir do centro de Londrina.</span><button type="button" class="toque" data-permitir><span class="pilula">Permitir</span></button></div>`);
  if (ctx.local === 'indisponivel') a.push(`<div class="aviso-linha"><span><b>Localização não encontrada.</b> Distâncias a partir do centro de Londrina.</span><button type="button" class="toque" data-permitir><span class="pilula">Tentar</span></button></div>`);
  if (ctx.local === 'fora') a.push(`<div class="aviso-linha"><span><b>Você está fora de Londrina.</b> Distâncias a partir do centro da cidade.</span></div>`);
  return a;
}

function alternarAviso(chave) {
  const av = ctx.usuario.avisos;
  if (av[chave]) delete av[chave]; else av[chave] = ctx.hoje;
  ctx.salvar();
  if (av[chave]) toast('Aviso salvo neste celular. A notificação chega na versão das lojas.');
}

function cartao(p, menor) {
  const km = brl(p.km, 1);
  const sel = p.id === st.sel;
  if (p.estado === 'normal') {
    return `<button type="button" class="posto${sel ? ' sel' : ''}" data-id="${p.id}" aria-pressed="${sel}">
      <span class="dx mono" aria-hidden="true">${esc(p.mono)}</span>
      <span class="meio"><span class="nome">${esc(p.nome)}</span><span class="dado tn">${esc(p.bandeira)} · ${km} km</span>
        <span class="idade tn">${ICONES.relogio}<span>${esc(p.preco.fonte)} · ${esc(textoIdade(p.preco.d, ctx.hoje))}</span></span></span>
      <span class="dir">${p.id === menor ? '<span class="selo">MENOR PREÇO</span>' : ''}<span class="valor tn"><small>R$</small><b>${brl(p.preco.v)}</b></span></span></button>`;
  }
  const chave = p.id + ':' + st.comb, on = !!ctx.usuario.avisos[chave];
  const linha = p.estado === 'ultimo'
    ? `Último preço R$ ${brl(p.preco.v)} · ${esc(p.preco.fonte)} · ${esc(textoIdade(p.preco.d, ctx.hoje))}`
    : p.preco ? `Sem preço há ${idadeDias(p.preco.d, ctx.hoje)} dias` : 'Sem preço registrado';
  return `<div class="posto velho${sel ? ' sel' : ''}" data-id="${p.id}" role="button" tabindex="0" aria-pressed="${sel}">
    <span class="dx mono" aria-hidden="true">${esc(p.mono)}</span>
    <span class="meio"><span class="nome">${esc(p.nome)}</span><span class="dado tn">${esc(p.bandeira)} · ${km} km</span><span class="dado tn">${linha}</span></span>
    <button type="button" class="btn-aviso${on ? ' on' : ''}" data-aviso="${esc(chave)}" aria-pressed="${on}">${ICONES.sino}<span>${on ? 'Aviso ativo' : 'Avisar-me'}</span></button></div>`;
}
