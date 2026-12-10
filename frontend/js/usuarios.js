(async () => {
  const eu = await menu();
  if (eu.perfil !== 'ADMIN') { location.href = 'dashboard.html'; return; }
  const tb = document.querySelector('#lista tbody'), msg = document.getElementById('msg'), f = document.getElementById('novo');
  async function carregar() {
    try {
      const us = await api('/api/usuarios');
      tb.innerHTML = us.length ? us.map((u) => `<tr>
        <td data-label="Nome">${esc(u.nome)}</td><td data-label="Utilizador" class="codigo">${esc(u.username)}</td><td data-label="Perfil">${esc(rotulo('perfil', u.perfil))}</td>
        <td data-label="Estado"><span class="badge ${u.ativo ? 'b-ok' : 'b-neutro'}">${u.ativo ? 'Ativo' : 'Inativo'}</span></td>
        <td data-label="Ações">${u.id === eu.id ? '<span class="suave">É você</span>' : `<div class="acoes"><button type="button" class="btn btn-sec btn-peq" data-a="ativo" data-id="${u.id}" data-v="${!u.ativo}">${u.ativo ? 'Desativar' : 'Ativar'}</button> <button type="button" class="btn btn-perigo btn-peq" data-a="del" data-id="${u.id}" data-n="${esc(u.username)}">Apagar</button></div>`}</td></tr>`).join('')
        : vazio(5, 'Ainda não há utilizadores', 'Crie o primeiro no formulário acima.');
    } catch (e) { if (e.message !== 'Sessão expirada') aviso(msg, 'Não foi possível carregar os utilizadores: ' + e.message); }
  }
  tb.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || !b.dataset.a) return;
    const d = b.dataset;
    try {
      if (d.a === 'del') { if (!confirm(`Apagar definitivamente o utilizador ${d.n}? Quem tem movimentações no histórico só pode ser desativado.`)) return; await api('/api/usuarios/' + d.id, { method: 'DELETE' }); }
      else await api(`/api/usuarios/${d.id}/ativo`, { method: 'PATCH', body: { ativo: d.v === 'true' } });
      aviso(msg, ''); carregar();
    } catch (err) { aviso(msg, err.message); window.scrollTo({ top: 0 }); }
  });
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await api('/api/usuarios', { method: 'POST', body: Object.fromEntries(new FormData(f)) }); f.reset(); aviso(msg, 'Utilizador criado.', 'ok'); carregar(); }
    catch (err) { aviso(msg, err.message); }
  });
  carregar();
})();
