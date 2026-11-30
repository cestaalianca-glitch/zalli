// Testes das regras do Zalli. Rodar na pasta app: node --test testes/
import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoPreco, textoIdade, idadeDias, montarPostos, resumoLista, consumo, conferirAbastecimento, etanolXGasolina, lerQrNfce, lerNumero, brl, ultimaQueda } from '../js/regras.js';

const HOJE = '2026-11-30';
const centro = { lat: -23.3045, lng: -51.1696 };
const perto = (dLat, dLng) => ({ lat: centro.lat + dLat, lng: centro.lng + dLng });

test('idade do preço: até 7 dias normal, 8 a 30 último conhecido, depois sem preço', () => {
  assert.equal(estadoPreco({ v: 6, d: '2026-11-23' }, HOJE), 'normal'); // 7 dias
  assert.equal(estadoPreco({ v: 6, d: '2026-11-22' }, HOJE), 'ultimo'); // 8 dias
  assert.equal(estadoPreco({ v: 6, d: '2026-10-31' }, HOJE), 'ultimo'); // 30 dias
  assert.equal(estadoPreco({ v: 6, d: '2026-10-30' }, HOJE), 'sem'); // 31 dias
  assert.equal(estadoPreco(null, HOJE), 'sem');
  assert.equal(idadeDias('2026-11-24', HOJE), 6);
  assert.equal(textoIdade('2026-11-30', HOJE), 'hoje');
  assert.equal(textoIdade('2026-11-29', HOJE), 'ontem');
  assert.equal(textoIdade('2026-11-24', HOJE), 'há 6 dias');
});

const P = (id, dLat, dLng, vende, precos) => ({ id, nome: id, ...perto(dLat, dLng), vende, precos });
const postos = [
  P('a', 0.005, 0, ['gc', 'et'], { gc: [{ v: 6.29, d: '2026-11-24' }] }),          // ~0,6 km
  P('b', 0.010, 0, ['gc'], { gc: [{ v: 6.29, d: '2026-11-25' }] }),                // ~1,1 km, empata com a
  P('c', 0.002, 0, ['gc'], { gc: [{ v: 5.10, d: '2026-11-10' }] }),                // ~0,2 km, barato mas velho (20 dias)
  P('d', 0.030, 0, ['gc'], { gc: [{ v: 6.10, d: '2026-11-29' }] }),                // ~3,3 km, fora de 2 km
  P('e', 0.001, 0, ['et'], { et: [{ v: 3.99, d: '2026-11-29' }] }),                // não vende gasolina
  P('f', 0.008, 0, ['gc'], {}),                                                    // vende, nunca teve preço
];

test('filtro: só aparece quem vende o combustível e está no raio', () => {
  const r = montarPostos({ postos, combustivel: 'gc', raioKm: 2, origem: centro, ordem: 'pa', hoje: HOJE });
  assert.deepEqual(r.visiveis.map(p => p.id).sort(), ['a', 'b', 'c', 'f']);
});

test('menor preço: só entre preços no prazo; no empate vence o mais perto', () => {
  const r = montarPostos({ postos, combustivel: 'gc', raioKm: 2, origem: centro, ordem: 'pa', hoje: HOJE });
  assert.equal(r.menor, 'a'); // c é mais barato mas tem 20 dias (último conhecido)
  assert.equal(r.min, 6.29);
  const r10 = montarPostos({ postos, combustivel: 'gc', raioKm: 10, origem: centro, ordem: 'pa', hoje: HOJE });
  assert.equal(r10.menor, 'd');
});

test('ordenação: por preço, sem preço recente vai para o fim por distância; por distância mistura todos', () => {
  const pa = montarPostos({ postos, combustivel: 'gc', raioKm: 2, origem: centro, ordem: 'pa', hoje: HOJE });
  assert.deepEqual(pa.lista.map(p => p.id), ['a', 'b', 'c', 'f']);
  const pd = montarPostos({ postos, combustivel: 'gc', raioKm: 2, origem: centro, ordem: 'pd', hoje: HOJE });
  assert.deepEqual(pd.lista.map(p => p.id), ['a', 'b', 'c', 'f']); // empate de preço: o mais perto primeiro
  const da = montarPostos({ postos, combustivel: 'gc', raioKm: 2, origem: centro, ordem: 'da', hoje: HOJE });
  assert.deepEqual(da.lista.map(p => p.id), ['c', 'a', 'f', 'b']);
  const dd = montarPostos({ postos, combustivel: 'gc', raioKm: 2, origem: centro, ordem: 'dd', hoje: HOJE });
  assert.deepEqual(dd.lista.map(p => p.id), ['b', 'f', 'a', 'c']);
});

test('posto selecionado sobe para o topo da lista', () => {
  const r = montarPostos({ postos, combustivel: 'gc', raioKm: 2, origem: centro, ordem: 'pa', hoje: HOJE, selecionado: 'f' });
  assert.equal(r.lista[0].id, 'f');
});

test('resumo da lista', () => {
  assert.equal(resumoLista('Gasolina comum', 6.19, 6.59), 'Gasolina comum · de R$ 6,19 a R$ 6,59');
  assert.equal(resumoLista('Etanol', 3.99, 3.99), 'Etanol · R$ 3,99');
  assert.equal(resumoLista('Diesel S500', null, null), 'Diesel S500 · sem preços recentes');
});

test('última queda de preço entre duas coletas', () => {
  const q = ultimaQueda([
    { nome: 'X', precos: { gc: [{ v: 6.39, d: '2026-11-24' }, { v: 6.49, d: '2026-11-17' }] } },
    { nome: 'Y', precos: { gc: [{ v: 6.59, d: '2026-11-24' }, { v: 6.39, d: '2026-11-17' }] } },
  ], 'gc');
  assert.equal(q.posto.nome, 'X');
  assert.equal(q.de, 6.49);
});

test('consumo: tanque cheio a tanque cheio, atribuído ao combustível que estava no tanque', () => {
  // O erro do protótipo: rodar 492 km com gasolina e abastecer etanol não pode entrar na média do etanol.
  const c = consumo([
    { km: 10000, litros: 40, combustivel: 'gc', cheio: true },
    { km: 10492, litros: 40, combustivel: 'et', cheio: true }, // trecho de gasolina: 492 km / 40 L
    { km: 10840, litros: 40, combustivel: 'et', cheio: true }, // trecho de etanol: 348 km / 40 L
  ]);
  assert.equal(c.gasolina.kml, 492 / 40);
  assert.equal(c.etanol.kml, 348 / 40);
});

test('consumo: abastecimento parcial soma litros; parcial de outro combustível tira o trecho da média', () => {
  const c = consumo([
    { km: 1000, litros: 45, combustivel: 'gc', cheio: true },
    { km: 1200, litros: 15, combustivel: 'gc', cheio: false },
    { km: 1500, litros: 25, combustivel: 'gc', cheio: true }, // 500 km / 40 L
    { km: 1700, litros: 10, combustivel: 'et', cheio: false }, // mistura
    { km: 2000, litros: 30, combustivel: 'gc', cheio: true }, // fora da média
  ]);
  assert.equal(c.gasolina.kml, 12.5);
  assert.equal(c.gasolina.trechos, 1);
  assert.equal(c.etanol, undefined);
});

test('consumo: sem dois tanques cheios não há média', () => {
  assert.deepEqual(consumo([{ km: 1, litros: 30, combustivel: 'gc', cheio: false }]), {});
});

test('formulário: valores absurdos pedem confirmação; hodômetro para trás é erro', () => {
  const abs = conferirAbastecimento({ litros: 900, valor: 27504, km: 948812 }, { kmAnterior: 48320 });
  assert.equal(abs.erros.length, 0);
  assert.equal(abs.avisos.length, 3);
  const normal = conferirAbastecimento({ litros: 41.2, valor: 259.15, km: 48812 }, { kmAnterior: 48320 });
  assert.deepEqual(normal, { erros: [], avisos: [] });
  const caro = conferirAbastecimento({ litros: 10, valor: 305.6, km: 48400 }, { kmAnterior: 48320 });
  assert.match(caro.avisos[0], /30,56 por litro/);
  const tras = conferirAbastecimento({ litros: 40, valor: 250, km: 48000 }, { kmAnterior: 48320 });
  assert.match(tras.erros[0], /48\.320/);
});

test('Etanol x Gasolina com o consumo real', () => {
  const r = etanolXGasolina({ kmlEtanol: 8.7, kmlGasolina: 12.4, precoEtanol: 4.09, precoGasolina: 6.19 });
  assert.equal(r.etanolCompensa, true);
  assert.ok(Math.abs(r.limiteEtanol - 4.343) < 0.001);
  assert.ok(Math.abs(r.custoE - 47.01) < 0.01);
});

test('números em português', () => {
  assert.equal(lerNumero('41,2'), 41.2);
  assert.equal(lerNumero('48.812'), 48812);
  assert.equal(lerNumero('1.234,56'), 1234.56);
  assert.ok(Number.isNaN(lerNumero('')));
  assert.equal(brl(118450, 0), '118.450');
  assert.equal(brl(6.5), '6,50');
});

test('QR Code da NFC-e: tira o CNPJ do posto, estado e mês da chave de acesso', () => {
  const chave = '41261101551729000119650010000123451000123456';
  const r = lerQrNfce(`http://www.fazenda.pr.gov.br/nfce/qrcode?p=${chave}|2|1|1|ABCDEF0123`);
  assert.equal(r.cnpj, '01551729000119');
  assert.equal(r.uf, 'PR');
  assert.equal(r.ano, 2026);
  assert.equal(r.mes, 11);
  assert.equal(r.nfce, true);
  assert.equal(r.valorTotal, null);
  const off = lerQrNfce(`https://www.fazenda.pr.gov.br/nfce/qrcode?p=${chave}|2|1|28|259.15|6a6b|1|ABC`);
  assert.equal(off.valorTotal, 259.15);
  assert.equal(off.dia, 28);
  assert.equal(lerQrNfce('https://exemplo.com/qualquer'), null);
});
