// Zalli: regras do app, sem tela e sem navegador (testadas em testes/regras.test.js).
// Idade do preço, lista e pinos da aba Postos, menor preço, consumo de tanque cheio a tanque cheio,
// Etanol x Gasolina, conferência de valores absurdos e leitura do QR Code da NFC-e.

// ---------- idade do preço (faixas aprovadas pelo Leonardo em 30/11/2026) ----------
export const FAIXAS = { normal: 7, ultimo: 30 }; // até 7 dias normal; 8 a 30 "último preço conhecido"; depois, sem preço

export const COMBUSTIVEIS = [
  ['gc', 'Gasolina comum'], ['ga', 'Gasolina aditivada'], ['et', 'Etanol'], ['s10', 'Diesel S10'], ['s500', 'Diesel S500'],
];
export const ORDENS = [['pa', 'Menor preço'], ['pd', 'Maior preço'], ['da', 'Menor distância'], ['dd', 'Maior distância']];

const DIA = 86400000;
const dataLocal = iso => { const [a, m, d] = iso.slice(0, 10).split('-').map(Number); return Date.UTC(a, m - 1, d); };
export function hojeISO(agora = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
  return p; // AAAA-MM-DD no horário de Brasília
}
export function idadeDias(dataISO, hoje) { return Math.round((dataLocal(hoje) - dataLocal(dataISO)) / DIA); }

export function estadoPreco(registro, hoje) {
  if (!registro) return 'sem';
  const d = idadeDias(registro.d, hoje);
  if (d < 0) return 'normal';
  if (d <= FAIXAS.normal) return 'normal';
  if (d <= FAIXAS.ultimo) return 'ultimo';
  return 'sem';
}

export function textoIdade(dataISO, hoje) {
  const d = idadeDias(dataISO, hoje);
  if (d <= 0) return 'hoje';
  if (d === 1) return 'ontem';
  return `há ${d} dias`;
}

// ---------- números ----------
export function brl(n, casas = 2) {
  const [i, f] = Math.abs(n).toFixed(casas).split('.');
  return (n < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (casas ? ',' + f : '');
}
export function lerNumero(texto) {
  let s = String(texto ?? '').trim().replace(/\s/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // "48.812" = 48812
  return Number(s);
}

export function distanciaKm(a, b) {
  const R = 6371, rad = x => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------- aba Postos ----------
// Devolve os postos do raio que vendem o combustível, já com estado do preço, a lista ordenada e o menor preço.
export function montarPostos({ postos, combustivel, raioKm, origem, ordem, hoje, selecionado = null }) {
  const vis = [];
  for (const p of postos) {
    if (!p.vende.includes(combustivel)) continue; // posto que não vende não aparece
    const km = distanciaKm(origem, p);
    if (km > raioKm) continue;
    const ultimo = (p.precos[combustivel] || [])[0] || null;
    const estado = estadoPreco(ultimo, hoje);
    vis.push({ ...p, km, preco: ultimo, estado });
  }
  const normais = vis.filter(r => r.estado === 'normal');
  const valores = normais.map(r => r.preco.v);
  const min = valores.length ? Math.min(...valores) : null;
  const max = valores.length ? Math.max(...valores) : null;
  const menor = normais.filter(r => r.preco.v === min).sort((a, b) => a.km - b.km)[0]?.id ?? null; // empate: o mais perto

  let lista;
  if (ordem === 'pa' || ordem === 'pd') {
    const dir = ordem === 'pa' ? 1 : -1;
    lista = normais.slice().sort((a, b) => dir * (a.preco.v - b.preco.v) || a.km - b.km)
      .concat(vis.filter(r => r.estado !== 'normal').sort((a, b) => a.km - b.km)); // sem preço recente vai para o fim
  } else {
    const dir = ordem === 'da' ? 1 : -1;
    lista = vis.slice().sort((a, b) => dir * (a.km - b.km));
  }
  const i = lista.findIndex(r => r.id === selecionado);
  if (i > 0) lista.unshift(lista.splice(i, 1)[0]);
  return { visiveis: vis, lista, menor, min, max, comPreco: normais.length };
}

export function resumoLista(nomeCombustivel, min, max) {
  if (min == null) return `${nomeCombustivel} · sem preços recentes`;
  if (min === max) return `${nomeCombustivel} · R$ ${brl(min)}`;
  return `${nomeCombustivel} · de R$ ${brl(min)} a R$ ${brl(max)}`;
}

// Queda de preço mais recente entre duas coletas seguidas (para o exemplo real do alerta no Clube).
export function ultimaQueda(postos, combustivel) {
  let melhor = null;
  for (const p of postos) {
    const h = p.precos[combustivel] || [];
    if (h.length < 2 || h[0].v >= h[1].v) continue;
    const q = { posto: p, de: h[1].v, para: h[0].v, d: h[0].d };
    if (!melhor || q.d > melhor.d || (q.d === melhor.d && q.de - q.para > melhor.de - melhor.para)) melhor = q;
  }
  return melhor;
}

// ---------- Garagem: consumo de tanque cheio a tanque cheio ----------
// Grupo de consumo do combustível: gasolina comum e aditivada rodam igual.
export const GRUPO = { gc: 'gasolina', ga: 'gasolina', et: 'etanol', s10: 'diesel', s500: 'diesel' };

// abastecimentos: [{km, litros, combustivel, cheio}] em qualquer ordem.
// Um trecho vai de um tanque cheio até o próximo tanque cheio: km rodados ÷ litros colocados depois do primeiro.
// O trecho é do combustível que estava no tanque (o do primeiro). Se entrou outro combustível no meio (carro flex), fica fora.
export function consumo(abastecimentos) {
  const a = abastecimentos.slice().sort((x, y) => x.km - y.km);
  const tot = {};
  let inicio = null, litros = 0, misturou = false;
  for (const ab of a) {
    if (inicio) {
      litros += ab.litros;
      if (GRUPO[ab.combustivel] !== GRUPO[inicio.combustivel] && !ab.cheio) misturou = true;
      if (ab.cheio) {
        const km = ab.km - inicio.km;
        if (!misturou && km > 0 && litros > 0) {
          const g = GRUPO[inicio.combustivel];
          tot[g] ||= { km: 0, litros: 0, trechos: 0 };
          tot[g].km += km; tot[g].litros += litros; tot[g].trechos++;
        }
      }
    }
    if (ab.cheio) { inicio = ab; litros = 0; misturou = false; }
  }
  for (const g of Object.keys(tot)) tot[g].kml = tot[g].km / tot[g].litros;
  return tot;
}

// Valores que pedem confirmação antes de salvar (o usuário pode confirmar; erro impede salvar).
export function conferirAbastecimento({ litros, valor, km }, { kmAnterior = null, tanqueL = 60 } = {}) {
  const erros = [], avisos = [];
  if (!(litros > 0)) erros.push('Informe os litros.');
  if (!(valor > 0)) erros.push('Informe o valor pago.');
  if (!(km > 0)) erros.push('Informe o hodômetro.');
  if (kmAnterior != null && km > 0 && km <= kmAnterior) erros.push(`O hodômetro precisa passar de ${brl(kmAnterior, 0)} km.`);
  if (erros.length) return { erros, avisos };
  if (litros > tanqueL * 1.15) avisos.push(`${brl(litros, 1)} L é mais do que cabe num tanque comum (${tanqueL} L).`);
  const pl = valor / litros;
  if (pl < 2.5 || pl > 12) avisos.push(`R$ ${brl(pl)} por litro está fora do normal.`);
  if (kmAnterior != null && km - kmAnterior > 2000) avisos.push(`São ${brl(km - kmAnterior, 0)} km desde o último abastecimento.`);
  return { erros, avisos };
}

// ---------- Clube: Etanol x Gasolina ----------
export function etanolXGasolina({ kmlEtanol, kmlGasolina, precoEtanol, precoGasolina }) {
  const custoE = (precoEtanol / kmlEtanol) * 100, custoG = (precoGasolina / kmlGasolina) * 100;
  return { custoE, custoG, etanolCompensa: custoE <= custoG, limiteEtanol: (precoGasolina * kmlEtanol) / kmlGasolina, diferenca: Math.abs(custoG - custoE) };
}

// ---------- leitor da nota fiscal (NFC-e) ----------
const UF = { 11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO', 21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA', 31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP', 41: 'PR', 42: 'SC', 43: 'RS', 50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF' };
// O QR Code da NFC-e traz um link com "p=" seguido da chave de acesso de 44 dígitos.
// Da chave saem o CNPJ de quem vendeu (o posto), o estado e o mês. A versão emitida fora do ar traz também dia e valor total.
export function lerQrNfce(texto) {
  const t = String(texto || '').trim();
  let p = null;
  try { p = new URL(t).searchParams.get('p'); } catch (_) { p = /[?&]p=([^&\s]+)/.exec(t)?.[1] ?? null; }
  const partes = (p ? decodeURIComponent(p) : t).split('|');
  const chave = (partes[0] || '').replace(/\D/g, '');
  if (chave.length !== 44) return null;
  const modelo = chave.slice(20, 22);
  const r = {
    url: /^https?:\/\//i.test(t) ? t : null,
    chave, uf: UF[Number(chave.slice(0, 2))] || null,
    ano: 2000 + Number(chave.slice(2, 4)), mes: Number(chave.slice(4, 6)),
    cnpj: chave.slice(6, 20), modelo, nfce: modelo === '65', valorTotal: null, dia: null,
  };
  // Emissão em contingência (versão 2): p = chave|2|tpAmb|dia|valor|digest|idToken|hash
  if (partes[1] === '2' && partes.length >= 8) {
    r.dia = Number(partes[3]) || null;
    const v = Number(String(partes[4]).replace(',', '.'));
    r.valorTotal = Number.isFinite(v) && v > 0 ? v : null;
  }
  return r;
}
