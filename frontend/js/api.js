async function api(url, opt = {}) {
  const fd = opt.body instanceof FormData;
  const r = await fetch(url, { method: opt.method || (opt.body ? 'POST' : 'GET'), credentials: 'same-origin',
    headers: fd ? undefined : { 'Content-Type': 'application/json' },
    body: opt.body ? (fd ? opt.body : JSON.stringify(opt.body)) : undefined });
  if (r.status === 401 && !url.includes('/auth/login')) { location.href = '/index.html'; throw new Error('Sessão expirada'); }
  const d = (r.headers.get('content-type') || '').includes('application/json') ? await r.json().catch(() => ({})) : {};
  if (!r.ok) throw new Error(d.erro || `Erro ${r.status}`);
  return d;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Texto legível para os códigos do sistema ---------- */
const ROTULOS = {
  perfil: { ADMIN: 'Administrador', DIRETOR: 'Diretor', AGENTE: 'Agente', CONSULTA: 'Consulta' },
  situacao: { PENDENTE_ADMISSAO: 'Aguarda admissão', PRESENTE: 'Presente', SOLTO: 'Solto', TRANSFERIDO: 'Transferido', EVADIDO: 'Evadido', FALECIDO: 'Falecido' },
  regime: { PREVENTIVO: 'Preventivo', CONDENADO: 'Condenado' },
  sexo: { MASCULINO: 'Masculino', FEMININO: 'Feminino' },
  tipo: { ENTRADA: 'Entrada', SOLTURA: 'Soltura', TRANSFERENCIA_ENVIADA: 'Transferência enviada', TRANSFERENCIA_RECEBIDA: 'Transferência recebida' },
  estado: { PENDENTE: 'Pendente', CONFIRMADA: 'Confirmada', REJEITADA: 'Rejeitada' },
};
const rotulo = (grupo, v) => (ROTULOS[grupo] && ROTULOS[grupo][v]) || String(v ?? '');
const COR_BADGE = { PRESENTE: 'b-ok', CONFIRMADA: 'b-ok', PENDENTE: 'b-aviso', PENDENTE_ADMISSAO: 'b-aviso', REJEITADA: 'b-perigo',
  TRANSFERIDO: 'b-info', SOLTO: 'b-neutro', EVADIDO: 'b-perigo', FALECIDO: 'b-neutro', CONDENADO: 'b-info', PREVENTIVO: 'b-aviso' };
function badge(grupo, v) { return `<span class="badge ${COR_BADGE[v] || 'b-neutro'}">${esc(rotulo(grupo, v))}</span>`; }
/* Motivos de entrada e saída: vêm do servidor (fonte única). Devolve {entrada, saida, permitidos}. */
let _motivos;
async function carregarMotivos() {
  if (!_motivos) {
    _motivos = await api('/api/motivos');
    ROTULOS.motivo = Object.fromEntries([..._motivos.entrada, ..._motivos.saida].map((m) => [m.codigo, m.rotulo]));
    ROTULOS.motivo.TRANSFERENCIA_ENTRADA = 'Transferência recebida'; ROTULOS.motivo.TRANSFERENCIA_SAIDA = 'Transferência enviada';
  }
  return _motivos;
}
/* Texto do motivo + detalhe + pena, para tabelas. */
function motivoTexto(m) {
  const a = m.motivoTipo ? rotulo('motivo', m.motivoTipo) : '';
  const partes = [a ? `<strong>${esc(a)}</strong>` : '', m.motivo ? esc(m.motivo) : '', m.pena ? `<em>Pena: ${esc(m.pena)}</em>` : ''].filter(Boolean);
  return partes.join('<br>') || '—';
}
function vazio(colunas, titulo, texto) {
  return `<tr class="vazio"><td colspan="${colunas}"><strong>${esc(titulo)}</strong>${esc(texto)}</td></tr>`;
}
/* Mostra uma mensagem junto ao formulário. tipo: 'erro' | 'ok' | 'info'. Texto vazio limpa. */
function aviso(el, texto, tipo = 'erro') { el.textContent = texto || ''; el.dataset.tipo = tipo; }

/* ---------- Datas e tamanhos ---------- */
const dataPT = (d) => (d ? new Date(d).toLocaleDateString('pt-PT', { timeZone: 'UTC' }) : '—');          // datas sem hora (nascimento)
const dataHoraPT = (d) => (d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const tamanhoPT = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : n + ' B');
function idadeDe(d) {
  if (!d) return null;
  const n = new Date(d), h = new Date();
  let i = h.getUTCFullYear() - n.getUTCFullYear();
  if (h.getMonth() < n.getUTCMonth() || (h.getMonth() === n.getUTCMonth() && h.getDate() < n.getUTCDate())) i--;
  return i >= 0 ? i : null;
}

/* ---------- Menu lateral ---------- */
const ICONES = {
  dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
  reclusos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.6.2 4.5 2 4.5 4.8"/></svg>',
  consulta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
  movimentacoes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/></svg>',
  usuarios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>',
};
const MARCA_SVG = '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#fff" fill-opacity=".14"/><path d="M20 8l9 3.5v7c0 6-3.9 10.4-9 12.5-5.1-2.1-9-6.5-9-12.5v-7z" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><path d="M15.5 19.5l3.2 3.2 5.8-6" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

async function menu() {
  const u = await api('/api/auth/me');
  let pag = location.pathname.split('/').pop() || 'index.html';
  if (pag === 'recluso.html') pag = 'consulta.html'; // a ficha pertence à secção Consultar reclusos

  const itens = [
    ['dashboard.html', 'Início', 'dashboard'],
    ['reclusos.html', 'Registar', 'reclusos'],
    ['consulta.html', 'Consultar reclusos', 'consulta'],
    ['movimentacoes.html', 'Movimentações', 'movimentacoes'],
  ];
  if (u.perfil === 'ADMIN') itens.push(['usuarios.html', 'Utilizadores', 'usuarios']);
  itens.push(['senha.html', 'Alterar senha', 'usuarios']);

  const iniciais = String(u.nome || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  document.getElementById('menu').innerHTML =
    `<div class="marca">${MARCA_SVG}<div><strong>SIGEP</strong><small>Gestão Penitenciária</small></div></div>
     <ul class="links">${itens.map(([href, txt, ic]) => `<li><a href="${href}"${pag === href ? ' aria-current="page"' : ''}>${ICONES[ic]}<span>${txt}</span></a></li>`).join('')}</ul>
     <div class="utilizador"><div class="avatar" aria-hidden="true">${esc(iniciais)}</div>
       <div><strong>${esc(u.nome)}</strong><small>${esc(rotulo('perfil', u.perfil))}</small></div>
       <button type="button" id="sair" class="btn btn-sec btn-peq">Sair</button></div>`;
  document.getElementById('menu').setAttribute('aria-label', 'Menu principal');
  document.getElementById('sair').addEventListener('click', async () => { await api('/api/auth/logout', { method: 'POST' }); location.href = '/index.html'; });
  return u;
}