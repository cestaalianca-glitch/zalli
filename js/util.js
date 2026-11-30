// Zalli: utilidades de tela (escape de texto, armazenamento local, aviso rápido, folha modal).

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Dados do usuário ficam só neste aparelho (sem conta e sem servidor nesta prévia).
const CHAVE = 'zalli.v1';
const PADRAO = { carro: null, abastecimentos: [], avisos: {} };
export function lerDados() {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch (_) { return { ...PADRAO }; }
}
export function gravarDados(d) {
  try { localStorage.setItem(CHAVE, JSON.stringify(d)); return true; } catch (_) { return false; }
}

export function toast(texto, ms = 3200) {
  const el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = texto;
  document.getElementById('app').appendChild(el);
  setTimeout(() => el.remove(), ms);
}

// Folha modal que sobe de baixo (padrão do "Novo abastecimento"). Devolve { caixa, fechar }.
export function abrirModal(titulo, htmlCorpo, { aoFechar } = {}) {
  const camada = document.getElementById('camada');
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<button type="button" class="veu-modal" aria-label="Fechar"></button>
    <section class="caixa" role="dialog" aria-label="${esc(titulo)}">
      <span class="alca" aria-hidden="true"></span>
      <div class="cab"><h2 class="dx">${esc(titulo)}</h2>
        <button type="button" class="btn-fechar" aria-label="Fechar"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      ${htmlCorpo}
    </section>`;
  const fechar = () => { m.remove(); aoFechar?.(); };
  m.querySelector('.veu-modal').onclick = fechar;
  m.querySelector('.btn-fechar').onclick = fechar;
  camada.appendChild(m);
  return { caixa: m.querySelector('.caixa'), fechar };
}

export const ICONES = {
  relogio: '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  sino: '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2.5h-15z"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>',
  mais: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  qr: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 13v3"/></svg>',
  visto: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function dataCurta(iso, hoje) {
  if (iso === hoje) return 'hoje';
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return `${DIAS[dt.getUTCDay()]}, ${d} ${MESES[m - 1]}`;
}
export const mesAno = iso => { const [a, m] = iso.split('-').map(Number); return `${MESES[m - 1]}/${a}`; };
