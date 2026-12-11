(async () => {
  const user = await menu();
  try { await carregarMotivos(); } catch { /* sem rótulos: mostra os códigos */ }
  const dia = document.getElementById('dia'); const qd = new URLSearchParams(location.search).get('data'); if (qd) dia.value = qd;
  const pode = ['ADMIN', 'DIRETOR'].includes(user.perfil), docs = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const tb = document.querySelector('#lista tbody'), sel = document.getElementById('estado'), msg = document.getElementById('msg');
  const VAZIO = {
    PENDENTE: ['Não há movimentações à espera', 'Tudo está confirmado ou rejeitado.'],
    CONFIRMADA: ['Ainda não há movimentações confirmadas', 'Aparecem aqui depois de confirmadas.'],
    REJEITADA: ['Não há movimentações rejeitadas', 'Aparecem aqui quando alguém rejeita um registo.'],
    '': ['Ainda não há movimentações', 'Registe uma entrada ou saída na página Reclusos.'],
  };
  async function carregar() {
    try {
      const ms = await api('/api/movimentacoes?estado=' + sel.value + (dia.value ? '&data=' + dia.value : ''));
      aviso(msg, '');
      tb.innerHTML = ms.length ? ms.map((m) => `<tr>
        <td data-label="Data">${esc(new Date(m.criadoEm).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }))}</td>
        <td data-label="Tipo">${esc(rotulo('tipo', m.tipo))}</td>
        <td data-label="Recluso"><div class="acoes">${m.recluso.fotoMime ? `<img class="thumb" alt="" src="/api/ficheiros/recluso/${m.recluso.id}/foto">` : ''}<a href="recluso.html?id=${m.recluso.id}"><span class="codigo">${esc(m.recluso.codigo)}</span><br>${esc(m.recluso.nome)}</a></div></td>
        <td data-label="Motivo / pena">${motivoTexto(m)}</td>
        <td data-label="Registado por">${esc(m.registadoPor.nome)}</td><td data-label="Estado">${badge('estado', m.estado)}</td>
        <td data-label="Documentos">${docs ? ((m.documentos || []).map((d) => `<a href="/api/ficheiros/documentos/${d.id}" target="_blank" rel="noopener">${esc(d.tipo)}</a>`).join(', ') || '-') : '-'}</td>
        <td data-label="Ações">${pode && m.estado === 'PENDENTE' ? `<div class="acoes"><button type="button" class="btn btn-peq" data-id="${m.id}" data-a="confirmar">Confirmar</button> <button type="button" class="btn btn-perigo btn-peq" data-id="${m.id}" data-a="rejeitar">Rejeitar</button></div>` : '-'}</td></tr>`).join('')
        : vazio(8, ...(VAZIO[sel.value] || VAZIO['']));
    } catch (e) { if (e.message !== 'Sessão expirada') aviso(msg, 'Não foi possível carregar as movimentações: ' + e.message); }
  }
  tb.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || !b.dataset.a) return;
    const verbo = b.dataset.a === 'confirmar' ? 'confirmar' : 'rejeitar';
    if (!confirm(`Tem a certeza que quer ${verbo} esta movimentação?`)) return;
    b.disabled = true;
    try { await api(`/api/movimentacoes/${b.dataset.id}/${b.dataset.a}`, { method: 'POST' }); aviso(msg, ''); carregar(); }
    catch (err) { aviso(msg, err.message); b.disabled = false; }
  });
  sel.addEventListener('change', carregar);
  dia.addEventListener('change', carregar);
  document.getElementById('limparDia').addEventListener('click', () => { dia.value = ''; carregar(); });
  carregar();
})();
