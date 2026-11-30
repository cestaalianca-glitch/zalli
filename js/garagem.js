// Zalli · aba Minha Garagem: o carro do usuário com a Tabela FIPE (API pública parallelum), hodômetro,
// consumo de tanque cheio a tanque cheio, último abastecimento e o registro (digitado ou pelo QR Code da nota fiscal).
// Tudo fica salvo só neste celular.
import { consumo, conferirAbastecimento, lerNumero, brl, distanciaKm, lerQrNfce } from './regras.js';
import { esc, abrirModal, toast, ICONES, dataCurta, mesAno } from './util.js';

const FIPE = 'https://parallelum.com.br/fipe/api/v1/carros';
let ctx, raiz;

export function montar(el, c, aoMudar) {
  ctx = c; raiz = el;
  aoMudar(() => { if (!raiz.hidden) render(); });
  render();
  atualizarFipeDoMes();
}
export function aoMostrar() { render(); }

const NOME_COMB = { gc: 'Gasolina comum', ga: 'Gasolina aditivada', et: 'Etanol', s10: 'Diesel S10', s500: 'Diesel S500' };
const CURTO = { gc: 'Comum', ga: 'Aditivada', et: 'Etanol', s10: 'S10', s500: 'S500' };
function tipoCarro(carro) {
  if (!carro) return 'flex';
  const t = `${carro.modelo} ${carro.combustivelFipe}`.toLowerCase();
  if (/diesel/.test(t)) return 'diesel';
  if (/flex|álcool|alcool|etanol/.test(t)) return 'flex';
  return 'gasolina';
}
const opcoesComb = carro => ({ flex: ['gc', 'ga', 'et'], gasolina: ['gc', 'ga'], diesel: ['s10', 's500'] })[tipoCarro(carro)];

const CARRO_SVG = `<svg class="carro" viewBox="0 0 288 110" fill="none" aria-hidden="true">
  <path d="M18 78c0-9 4-15 13-18l38-9 33-22c8-5 15-7 25-7h52c11 0 19 3 27 10l25 21 36 6c11 2 17 8 17 17v4c0 4-3 7-7 7h-20" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M90 87h104M18 82v3c0 2 1 2 3 2h18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
  <path d="M108 50l24-18c5-3 9-4 15-4h21v22zM176 28h12c8 0 13 2 19 7l16 15h-47z" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="64" cy="86" r="16" stroke="currentColor" stroke-width="3"/><circle cx="64" cy="86" r="6" stroke="currentColor" stroke-width="2.4"/>
  <circle cx="220" cy="86" r="16" stroke="currentColor" stroke-width="3"/><circle cx="220" cy="86" r="6" stroke="currentColor" stroke-width="2.4"/>
  <ellipse cx="144" cy="103" rx="120" ry="3" fill="#D9D9DE"/></svg>`;

function ultimoKm() {
  const a = ctx.usuario.abastecimentos;
  const km = a.length ? Math.max(...a.map(x => x.km)) : null;
  return km ?? ctx.usuario.carro?.kmInicial ?? null;
}

function render() {
  const u = ctx.usuario, carro = u.carro;
  const abs = u.abastecimentos.slice().sort((a, b) => b.km - a.km);
  const ult = abs[0];
  const cons = consumo(u.abastecimentos);
  const tipo = tipoCarro(carro);
  const principal = tipo === 'diesel' ? cons.diesel : cons.gasolina;
  const km = ultimoKm();
  const dataKm = ult ? ult.data : carro?.dataKmInicial;

  const nomeModelo = carro ? carro.modelo.split(' ')[0] : '';
  const versao = carro ? carro.modelo.split(' ').slice(1).join(' ') : '';
  const veiculo = carro
    ? `<section class="veiculo" aria-label="Veículo"><div class="topo"><div style="display:flex;flex-direction:column;gap:1px;min-width:0">
        <span class="marca">${esc(carro.marca)}</span><span class="dx modelo">${esc(nomeModelo)}</span>
        <span class="versao tn">${esc(versao ? versao + ' · ' : '')}${esc(String(carro.ano))}</span></div>
        <span class="etiqueta">${tipo === 'flex' ? 'Flex' : tipo === 'diesel' ? 'Diesel' : 'Gasolina'}</span></div>${CARRO_SVG}</section>`
    : `<section class="veiculo" aria-label="Veículo"><div class="topo"><div style="display:flex;flex-direction:column;gap:1px">
        <span class="marca">Minha Garagem</span><span class="dx modelo">Seu carro</span><span class="versao">Cadastre para ver a FIPE e o consumo.</span></div></div>
        <button type="button" class="btn-discreto" id="g-cad">${ICONES.mais}<span>Cadastrar carro</span></button></section>`;

  const fipe = carro?.valor
    ? `<div class="cartao indicador largo"><div style="display:flex;flex-direction:column;gap:4px"><span class="rotulo">Tabela FIPE</span>
        <span class="tn"><span class="unid">R$</span><span class="num-grande">${brl(carro.valor, 0)}</span></span></div>
        <span class="apoio tn" style="padding-bottom:5px">ref. ${esc(carro.mesRef)}</span></div>`
    : `<button type="button" class="cartao indicador largo" id="g-cad2" style="text-align:left"><div style="display:flex;flex-direction:column;gap:4px"><span class="rotulo">Tabela FIPE</span>
        <span class="tn"><span class="num-grande" style="color:var(--desab)">—</span></span></div><span class="apoio" style="padding-bottom:5px">${carro ? 'FIPE indisponível agora' : 'cadastre o carro'}</span></button>`;

  const linhaConsumo = (() => {
    if (tipo === 'diesel') return cons.diesel ? `${cons.diesel.trechos} ${cons.diesel.trechos === 1 ? 'trecho' : 'trechos'} medido${cons.diesel.trechos === 1 ? '' : 's'}` : 'precisa de 2 tanques cheios';
    if (tipo === 'gasolina') return cons.gasolina ? 'gasolina' : 'precisa de 2 tanques cheios';
    if (!cons.gasolina && !cons.etanol) return 'precisa de 2 tanques cheios';
    return `gasolina · etanol ${cons.etanol ? brl(cons.etanol.kml, 1) : '—'}`;
  })();
  const principalTxt = principal ? brl(principal.kml, 1) : tipo === 'flex' && cons.etanol ? brl(cons.etanol.kml, 1) : '—';

  const ultimo = ult
    ? `<div class="l1"><h2 class="rotulo" style="margin:0">Último abastecimento</h2><span class="tn" style="font-size:12.5px;line-height:16px;color:var(--sec)">${esc(dataCurta(ult.data, ctx.hoje))}</span></div>
      <div class="l2"><span class="dx mono" aria-hidden="true">${esc(ult.mono || '··')}</span><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
        <span style="font-size:16px;line-height:21px;font-weight:600;letter-spacing:-.01em">${esc(ult.postoNome)}</span>
        <span style="font-size:12.5px;line-height:16px;color:var(--apoio)">${esc(ult.bandeira ? ult.bandeira + ' · ' : '')}${esc(NOME_COMB[ult.combustivel])}${ult.cheio ? ' · tanque cheio' : ''}</span></div></div>
      <div class="l3"><div style="display:flex;flex-direction:column;gap:2px"><span class="apoio">Litragem</span><span class="tn" style="display:flex;align-items:baseline;gap:4px"><span class="num">${brl(ult.litros, 1)}</span><span style="font-size:13px;font-weight:500;color:var(--apoio)">L</span></span></div>
        <div style="display:flex;flex-direction:column;gap:2px"><span class="apoio">Valor pago</span><span class="tn" style="display:flex;align-items:baseline;gap:4px"><span style="font-size:13px;font-weight:500;color:var(--apoio)">R$</span><span class="num">${brl(ult.valor)}</span></span></div></div>`
    : `<div class="l1"><h2 class="rotulo" style="margin:0">Último abastecimento</h2></div>
      <p style="margin:0;font-size:13.5px;line-height:19px;color:var(--sec)">Nenhum abastecimento ainda. Registre os próximos, de preferência com o tanque cheio, para o Zalli calcular o seu consumo real.</p>`;

  raiz.innerHTML = `<main class="rolagem ns">
    <header class="cab-tela"><span class="sobrelinha">ZALLI · LONDRINA</span><h1 class="dx titulo-tela">Minha Garagem</h1></header>
    ${veiculo}
    <section class="grade2" aria-label="Indicadores do veículo">${fipe}
      <div class="cartao indicador"><span class="rotulo">Hodômetro</span><span class="tn"><span class="num-grande">${km != null ? brl(km, 0) : '—'}</span><span class="unid">km</span></span>
        <span class="apoio tn">${dataKm ? 'leitura de ' + esc(dataCurta(dataKm, ctx.hoje)) : 'sem leitura'}</span></div>
      <div class="cartao indicador"><span class="rotulo">Consumo médio</span><span class="tn"><span class="num-grande">${principalTxt}</span><span class="unid">km/L</span></span>
        <span class="apoio tn">${esc(linhaConsumo)}</span></div></section>
    <section class="cartao ultimo" aria-label="Último abastecimento">${ultimo}
      <button type="button" class="btn-discreto" id="g-novo">${ICONES.mais}<span>Registrar abastecimento</span></button></section>
    ${carro ? `<button type="button" class="btn-discreto" id="g-trocar" style="align-self:center;border-color:transparent;background:transparent;color:var(--apoio);font-weight:500">Trocar carro</button>` : ''}
  </main>`;
  raiz.querySelector('#g-novo').onclick = () => abrirAbastecimento();
  raiz.querySelector('#g-cad')?.addEventListener('click', abrirCadastro);
  raiz.querySelector('#g-cad2')?.addEventListener('click', abrirCadastro);
  raiz.querySelector('#g-trocar')?.addEventListener('click', abrirCadastro);
}

// ---------- cadastro do carro pela Tabela FIPE ----------
async function fipe(caminho) {
  const r = await fetch(FIPE + caminho);
  if (!r.ok) throw new Error('FIPE ' + r.status);
  return r.json();
}
function opcoes(lista, vazio) { return `<option value="">${esc(vazio)}</option>` + lista.map(i => `<option value="${esc(i.codigo)}">${esc(i.nome)}</option>`).join(''); }

function abrirCadastro() {
  const c = ctx.usuario.carro;
  const { caixa, fechar } = abrirModal('Seu carro', `
    <div class="campo"><label for="c-marca">Marca</label><select id="c-marca" disabled><option>Carregando…</option></select></div>
    <div class="campo"><label for="c-modelo">Modelo</label><select id="c-modelo" disabled><option value="">Escolha a marca</option></select></div>
    <div class="campo"><label for="c-ano">Ano</label><select id="c-ano" disabled><option value="">Escolha o modelo</option></select></div>
    <div class="grade2"><div class="campo"><label for="c-km">Hodômetro (km)</label><input id="c-km" class="tn" type="text" inputmode="numeric" autocomplete="off" value="${c?.kmInicial != null ? brl(ultimoKm() ?? c.kmInicial, 0) : ''}"></div>
      <div class="campo"><label for="c-tanque">Tanque (L)</label><input id="c-tanque" class="tn" type="text" inputmode="numeric" autocomplete="off" value="${c?.tanqueL ?? 50}"></div></div>
    <span class="dica tn" id="c-dica" aria-live="polite">Valores da Tabela FIPE (preço médio de mercado).</span>
    <button type="button" class="btn-principal" id="c-salvar" disabled>Salvar carro</button>`);
  const $ = s => caixa.querySelector(s);
  const dica = t => { $('#c-dica').textContent = t; };
  const pronto = () => { $('#c-salvar').disabled = !($('#c-ano').value && lerNumero($('#c-km').value) > 0); };
  fipe('/marcas').then(m => { $('#c-marca').innerHTML = opcoes(m, 'Escolha a marca'); $('#c-marca').disabled = false; })
    .catch(() => dica('A Tabela FIPE não respondeu. Confira a internet e tente de novo.'));
  $('#c-marca').onchange = async () => {
    $('#c-modelo').disabled = true; $('#c-ano').disabled = true; $('#c-ano').innerHTML = '<option value="">Escolha o modelo</option>'; pronto();
    if (!$('#c-marca').value) return;
    $('#c-modelo').innerHTML = '<option>Carregando…</option>';
    try { const r = await fipe(`/marcas/${$('#c-marca').value}/modelos`); $('#c-modelo').innerHTML = opcoes(r.modelos, 'Escolha o modelo'); $('#c-modelo').disabled = false; }
    catch (_) { dica('A Tabela FIPE não respondeu. Tente de novo.'); }
  };
  $('#c-modelo').onchange = async () => {
    $('#c-ano').disabled = true; pronto();
    if (!$('#c-modelo').value) return;
    $('#c-ano').innerHTML = '<option>Carregando…</option>';
    try { const r = await fipe(`/marcas/${$('#c-marca').value}/modelos/${$('#c-modelo').value}/anos`); $('#c-ano').innerHTML = opcoes(r, 'Escolha o ano'); $('#c-ano').disabled = false; }
    catch (_) { dica('A Tabela FIPE não respondeu. Tente de novo.'); }
  };
  $('#c-ano').onchange = pronto; $('#c-km').oninput = pronto;
  $('#c-salvar').onclick = async () => {
    $('#c-salvar').disabled = true; dica('Consultando a Tabela FIPE…');
    const cod = { marca: $('#c-marca').value, modelo: $('#c-modelo').value, ano: $('#c-ano').value };
    try {
      const f = await fipe(`/marcas/${cod.marca}/modelos/${cod.modelo}/anos/${cod.ano}`);
      const kmTxt = lerNumero($('#c-km').value), tanque = lerNumero($('#c-tanque').value);
      ctx.usuario.carro = {
        marca: f.Marca.replace(/^VW - /, ''), modelo: f.Modelo, ano: f.AnoModelo === 32000 ? '0 km' : f.AnoModelo, combustivelFipe: f.Combustivel,
        valor: lerNumero(f.Valor.replace(/[^\d,]/g, '')), mesRef: mesRefCurto(f.MesReferencia), codigoFipe: f.CodigoFipe, cod,
        consultadoEm: ctx.hoje, tanqueL: tanque > 10 && tanque < 200 ? tanque : 50,
        kmInicial: Math.round(kmTxt), dataKmInicial: ctx.hoje,
      };
      ctx.salvar(); fechar(); toast('Carro salvo neste celular.');
    } catch (_) { dica('A Tabela FIPE não respondeu. Tente de novo em instantes.'); $('#c-salvar').disabled = false; }
  };
}
const MESES = { janeiro: 'jan', fevereiro: 'fev', 'março': 'mar', abril: 'abr', maio: 'mai', junho: 'jun', julho: 'jul', agosto: 'ago', setembro: 'set', outubro: 'out', novembro: 'nov', dezembro: 'dez' };
function mesRefCurto(t) { const m = /(\w+)\s+de\s+(\d{4})/i.exec(String(t).trim()); return m ? `${MESES[m[1].toLowerCase()] || m[1]}/${m[2]}` : String(t).trim(); }

async function atualizarFipeDoMes() { // uma consulta por mês, quando o app abre
  const c = ctx.usuario.carro;
  if (!c?.cod || (c.consultadoEm || '').slice(0, 7) === ctx.hoje.slice(0, 7) || !navigator.onLine) return;
  try {
    const f = await fipe(`/marcas/${c.cod.marca}/modelos/${c.cod.modelo}/anos/${c.cod.ano}`);
    Object.assign(c, { valor: lerNumero(f.Valor.replace(/[^\d,]/g, '')), mesRef: mesRefCurto(f.MesReferencia), consultadoEm: ctx.hoje });
    ctx.salvar();
  } catch (_) {}
}

// ---------- novo abastecimento ----------
function postosPerto() {
  if (!ctx.dados) return [];
  return ctx.dados.postos.map(p => ({ ...p, km: distanciaKm(ctx.origem, p) })).sort((a, b) => a.km - b.km);
}

function abrirAbastecimento(pre = {}) {
  const carro = ctx.usuario.carro;
  const combs = opcoesComb(carro);
  const lista = postosPerto();
  const f = { postoId: pre.postoId ?? lista[0]?.id ?? '', comb: combs.includes(pre.comb) ? pre.comb : combs[0], litros: pre.litros ?? '', valor: pre.valor ?? '', km: '', cheio: true, nota: pre.nota ?? null, data: pre.data ?? ctx.hoje, confirmando: false };
  const kmAnt = ultimoKm();
  const nomeNota = pre.nota && !lista.some(p => p.id === pre.nota.cnpj) ? `Posto da nota (CNPJ ${pre.nota.cnpj})` : null;
  const { caixa, fechar } = abrirModal('Novo abastecimento', `
    <button type="button" class="btn-discreto" id="a-ler">${ICONES.qr}<span>Ler QR Code da nota fiscal</span></button>
    ${pre.nota ? `<div class="confirmar"><span><b>Nota lida.</b> ${pre.nota.uf || ''} · ${String(pre.nota.mes).padStart(2, '0')}/${pre.nota.ano}${pre.nota.valorTotal ? ` · total R$ ${brl(pre.nota.valorTotal)}` : ''}. Confira litros e valor no cupom${pre.nota.url ? ' ou no site da Fazenda' : ''}.</span>${pre.nota.url ? `<a href="${esc(pre.nota.url)}" target="_blank" rel="noopener" style="font-weight:600;color:var(--enfase)">Abrir a nota no site da Fazenda</a>` : ''}</div>` : ''}
    <div class="campo"><label for="a-posto">Posto</label><select id="a-posto">
      ${nomeNota ? `<option value="nota:${esc(pre.nota.cnpj)}">${esc(nomeNota)}</option>` : ''}
      ${lista.slice(0, 40).map(p => `<option value="${p.id}"${p.id === f.postoId ? ' selected' : ''}>${esc(p.nome)} · ${brl(p.km, 1)} km</option>`).join('')}
      <option value="">Outro posto</option></select></div>
    <div class="campo"><span class="lbl">Combustível</span><div class="segmento" role="group" aria-label="Combustível" style="--n:${combs.length}" id="a-comb"></div></div>
    <div class="grade2"><div class="campo"><label for="a-litros">Litros</label><input id="a-litros" class="tn" type="text" inputmode="decimal" autocomplete="off" value="${esc(f.litros)}"></div>
      <div class="campo"><label for="a-valor">Valor pago (R$)</label><input id="a-valor" class="tn" type="text" inputmode="decimal" autocomplete="off" value="${esc(f.valor)}"></div></div>
    <div class="campo"><label for="a-km">Hodômetro (km)</label><input id="a-km" class="tn" type="text" inputmode="numeric" autocomplete="off"></div>
    <div class="campo"><span class="lbl">Encheu o tanque?</span><div class="segmento" role="group" aria-label="Encheu o tanque?" style="--n:2" id="a-cheio"></div></div>
    <span class="dica tn" id="a-dica" aria-live="polite"></span>
    <div id="a-conf"></div>
    <button type="button" class="btn-principal" id="a-salvar" disabled>Salvar abastecimento</button>`);
  const $ = s => caixa.querySelector(s);
  if (nomeNota) { $('#a-posto').value = 'nota:' + pre.nota.cnpj; f.postoId = $('#a-posto').value; }
  const seg = () => {
    $('#a-comb').innerHTML = combs.map(c => `<button type="button" data-c="${c}" class="${c === f.comb ? 'on' : ''}" aria-pressed="${c === f.comb}">${CURTO[c]}</button>`).join('');
    $('#a-comb').querySelectorAll('button').forEach(b => b.onclick = () => { f.comb = b.dataset.c; seg(); });
    $('#a-cheio').innerHTML = [[true, 'Sim'], [false, 'Não']].map(([v, t]) => `<button type="button" data-v="${v}" class="${v === f.cheio ? 'on' : ''}" aria-pressed="${v === f.cheio}">${t}</button>`).join('');
    $('#a-cheio').querySelectorAll('button').forEach(b => b.onclick = () => { f.cheio = b.dataset.v === 'true'; seg(); });
  };
  const atualizar = () => {
    f.confirmando = false; $('#a-conf').innerHTML = '';
    const L = lerNumero($('#a-litros').value), V = lerNumero($('#a-valor').value), K = lerNumero($('#a-km').value);
    const { erros } = conferirAbastecimento({ litros: L, valor: V, km: K }, { kmAnterior: kmAnt, tanqueL: carro?.tanqueL ?? 50 });
    let dica = '';
    if (L > 0 && V > 0) dica = `R$ ${brl(V / L)} por litro`;
    if (K > 0 && kmAnt != null && K > kmAnt) dica += `${dica ? ' · ' : ''}${brl(K - kmAnt, 0)} km desde o último`;
    if (erros.length && (L || V || K)) dica = erros[erros.length - 1];
    if (!L && !V && !K) dica = 'Informe os litros, o valor pago e o hodômetro.';
    $('#a-dica').textContent = dica;
    $('#a-salvar').disabled = erros.length > 0;
    $('#a-salvar').textContent = 'Salvar abastecimento';
  };
  seg(); atualizar();
  ['#a-litros', '#a-valor', '#a-km'].forEach(s => $(s).oninput = atualizar);
  $('#a-posto').onchange = () => { f.postoId = $('#a-posto').value; };
  $('#a-ler').onclick = () => { fechar(); abrirLeitor(); };
  $('#a-salvar').onclick = () => {
    const L = lerNumero($('#a-litros').value), V = lerNumero($('#a-valor').value), K = Math.round(lerNumero($('#a-km').value));
    const { erros, avisos } = conferirAbastecimento({ litros: L, valor: V, km: K }, { kmAnterior: kmAnt, tanqueL: carro?.tanqueL ?? 50 });
    if (erros.length) return;
    if (avisos.length && !f.confirmando) { // valor fora do plausível: pede confirmação antes de salvar
      f.confirmando = true;
      $('#a-conf').innerHTML = `<div class="confirmar" role="alert"><b>Confira antes de salvar</b>${avisos.map(a => `<span>${esc(a)}</span>`).join('')}</div>`;
      $('#a-salvar').textContent = 'Está certo, salvar';
      return;
    }
    const id = String($('#a-posto').value || '');
    const p = lista.find(x => x.id === id);
    ctx.usuario.abastecimentos.push({
      id: Date.now().toString(36), data: f.data, postoId: p ? p.id : null,
      postoNome: p ? p.nome : id.startsWith('nota:') ? nomeNota : 'Outro posto', bandeira: p?.bandeira ?? null, mono: p?.mono ?? '··',
      combustivel: f.comb, litros: L, valor: V, km: K, cheio: f.cheio, fonte: f.nota ? 'nota' : 'digitado', chaveNota: f.nota?.chave ?? null,
    });
    ctx.salvar(); fechar();
    toast(f.cheio ? 'Abastecimento salvo. O consumo é medido de tanque cheio a tanque cheio.' : 'Abastecimento salvo.');
  };
}

// ---------- leitor do QR Code da nota fiscal ----------
function abrirLeitor() {
  let fluxo = null, parar = false;
  const { caixa, fechar } = abrirModal('Ler nota fiscal', `
    <div class="camera"><video id="q-video" playsinline muted></video><span class="mira" aria-hidden="true"></span></div>
    <span class="dica" id="q-dica" aria-live="polite">Aponte a câmera para o QR Code do cupom. Funciona com a nota do consumidor (NFC-e).</span>
    <canvas id="q-canvas" hidden></canvas>`, { aoFechar: () => { parar = true; fluxo?.getTracks().forEach(t => t.stop()); } });
  const $ = s => caixa.querySelector(s);
  const dica = t => { $('#q-dica').textContent = t; };
  if (!navigator.mediaDevices?.getUserMedia) { dica('Este navegador não deixa usar a câmera. Registre o abastecimento digitando.'); return; }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(s => {
    fluxo = s; const v = $('#q-video'); v.srcObject = s; v.play();
    const cv = $('#q-canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    const detector = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
    const ler = async () => {
      if (parar) return;
      if (v.readyState >= 2) {
        let texto = null;
        try {
          if (detector) { const r = await detector.detect(v); texto = r[0]?.rawValue ?? null; }
          else if (window.jsQR) {
            const w = Math.min(720, v.videoWidth), h = Math.round(v.videoHeight * (w / v.videoWidth));
            cv.width = w; cv.height = h; g.drawImage(v, 0, 0, w, h);
            texto = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data ?? null;
          }
        } catch (_) {}
        if (texto) {
          const nota = lerQrNfce(texto);
          if (nota) {
            parar = true; fluxo.getTracks().forEach(t => t.stop()); fechar();
            const dia = nota.dia && nota.ano && nota.mes ? `${nota.ano}-${String(nota.mes).padStart(2, '0')}-${String(nota.dia).padStart(2, '0')}` : ctx.hoje;
            abrirAbastecimento({ postoId: nota.cnpj, nota, valor: nota.valorTotal ? brl(nota.valorTotal) : '', data: dia <= ctx.hoje ? dia : ctx.hoje });
            return;
          }
          dica('Esse QR Code não é de uma nota fiscal do consumidor. Tente o QR do cupom.');
        }
      }
      setTimeout(ler, 250);
    };
    ler();
  }).catch(() => dica('Sem acesso à câmera. Permita a câmera para o Zalli nos ajustes do celular, ou registre digitando.'));
}
