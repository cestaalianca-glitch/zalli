// Zalli: entrada do app. Carrega os dados, pede a localização, troca de aba pela barra e avisa quando falta internet.
import { hojeISO, distanciaKm } from './regras.js';
import { lerDados, gravarDados } from './util.js';
import * as Postos from './postos.js';
import * as Garagem from './garagem.js';
import * as Clube from './clube.js';

export const CENTRO_LONDRINA = { lat: -23.3045, lng: -51.1696 };
const RAIO_CIDADE_KM = 30; // fora disso a distância é medida a partir do centro de Londrina

const ctx = {
  hoje: hojeISO(),
  dados: null,           // app/data/postos.json
  erroDados: null,
  usuario: lerDados(),   // carro, abastecimentos, avisos (só neste aparelho)
  origem: CENTRO_LONDRINA,
  local: 'pedindo',      // pedindo | ok | negado | fora | indisponivel
  online: navigator.onLine,
  salvar() { gravarDados(ctx.usuario); avisar(); },
  pedirLocalizacao,
};
const ouvintes = new Set();
export function aoMudar(fn) { ouvintes.add(fn); }
function avisar() { for (const fn of ouvintes) try { fn(ctx); } catch (e) { console.error(e); } }

const ABAS = { garagem: Garagem, postos: Postos, clube: Clube };
const montadas = new Set();
function irPara(aba) {
  if (!ABAS[aba]) aba = 'postos';
  for (const nome of Object.keys(ABAS)) {
    const el = document.getElementById('tela-' + nome);
    el.hidden = nome !== aba;
    document.querySelector(`.barra a[data-aba="${nome}"]`).toggleAttribute('aria-current', nome === aba);
    if (nome === aba) document.querySelector(`.barra a[data-aba="${nome}"]`).setAttribute('aria-current', 'page');
  }
  if (!montadas.has(aba)) { ABAS[aba].montar(document.getElementById('tela-' + aba), ctx, aoMudar); montadas.add(aba); }
  ABAS[aba].aoMostrar?.(ctx);
  document.getElementById('camada').innerHTML = '';
}

function pedirLocalizacao(forcar = false) {
  if (!('geolocation' in navigator)) { ctx.local = 'indisponivel'; avisar(); return; }
  if (!forcar) ctx.local = 'pedindo';
  navigator.geolocation.getCurrentPosition(
    pos => {
      const aqui = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (distanciaKm(aqui, CENTRO_LONDRINA) > RAIO_CIDADE_KM) { ctx.local = 'fora'; ctx.origem = CENTRO_LONDRINA; ctx.posicaoReal = aqui; }
      else { ctx.local = 'ok'; ctx.origem = aqui; }
      avisar();
    },
    err => { ctx.local = err.code === 1 ? 'negado' : 'indisponivel'; ctx.origem = CENTRO_LONDRINA; avisar(); },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
  );
}

async function carregarDados() {
  try {
    const r = await fetch('data/postos.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    ctx.dados = await r.json();
  } catch (e) {
    ctx.erroDados = 'Não foi possível carregar os postos. Confira a internet e abra o app de novo.';
  }
  avisar();
}

window.addEventListener('online', () => { ctx.online = true; avisar(); });
window.addEventListener('offline', () => { ctx.online = false; avisar(); });
window.addEventListener('hashchange', () => irPara(location.hash.slice(1)));
document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx.hoje !== hojeISO()) { ctx.hoje = hojeISO(); avisar(); } });

irPara(location.hash.slice(1) || 'postos');
pedirLocalizacao();
carregarDados();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
