(async () => {
  const user = await menu(); // preenche o menu lateral
  const pode = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const podeApagar = user.perfil === 'ADMIN';
  const $ = (id) => document.getElementById(id);
  const tb = document.querySelector('#lista tbody');
  const msgLista = $('msgLista');
  const formPesquisa = $('formPesquisa');
  const input = $('q');

  let termo = '';

  async function carregar() {
    try {
      const rs = await api('/api/reclusos?q=' + encodeURIComponent(termo));
      aviso(msgLista, '');
      tb.innerHTML = rs.length
        ? rs.map((r) => `<tr>
            <td data-label="">${r.fotoMime
              ? `<img class="thumb" alt="Fotografia de ${esc(r.nome)}" src="/api/ficheiros/recluso/${r.id}/foto">`
              : `<div class="sem-foto" aria-hidden="true">${esc(String(r.nome || '?')[0])}</div>`}</td>
            <td data-label="Código" class="codigo">${esc(r.codigo)}</td>
            <td data-label="Nome">${esc(r.nome)}</td>
            <td data-label="Situação">${badge('situacao', r.situacao)}</td>
            <td data-label="Situação jurídica">${badge('regime', r.regime)}</td>
            <td data-label="Ações"><div class="acoes">
              <a class="btn btn-linha btn-peq" href="recluso.html?id=${r.id}">Ver ficha</a>
              ${pode && r.situacao === 'PRESENTE' ? `<a class="btn btn-sec btn-peq" href="reclusos.html?reclusoId=${r.id}&cod=${encodeURIComponent(r.codigo)}&nome=${encodeURIComponent(r.nome)}">Registar saída</a>` : ''}
              ${podeApagar ? `<button type="button" class="btn btn-perigo btn-peq" data-a="apagar" data-id="${r.id}" data-cod="${esc(r.codigo)}" data-nome="${esc(r.nome)}">Apagar</button>` : ''}
            </div></td>
          </tr>`).join('')
        : vazio(6,
            termo ? 'Nenhum recluso encontrado' : 'Ainda não há reclusos registados',
            termo ? 'Verifique o nome, código ou nº de processo e tente outra vez.' : 'Registe uma entrada na página Registar.');
    } catch (e) {
      if (e.message !== 'Sessão expirada')
        aviso(msgLista, 'Não foi possível carregar a lista: ' + e.message);
    }
  }

  // Apagar recluso (só Administrador). O servidor exige o código do recluso como confirmação.
  tb.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-a="apagar"]');
    if (!b || !podeApagar) return;
    const { id, cod, nome } = b.dataset;
    const escrito = prompt(
      `Apagar definitivamente o recluso ${cod} - ${nome}?\n\n` +
      'Esta ação não pode ser desfeita e remove também a fotografia, os processos, as movimentações e os documentos.\n\n' +
      `Para confirmar, escreva o código do recluso: ${cod}`);
    if (escrito === null) return; // cancelou
    if (escrito.trim() !== cod) { aviso(msgLista, 'O código escrito não corresponde. O recluso não foi apagado.'); return; }
    b.disabled = true;
    try {
      await api('/api/reclusos/' + encodeURIComponent(id), { method: 'DELETE', body: { codigo: cod } });
      await carregar();
      aviso(msgLista, `Recluso ${cod} apagado.`, 'ok');
    } catch (err) {
      if (err.message !== 'Sessão expirada') aviso(msgLista, 'Não foi possível apagar: ' + err.message);
      b.disabled = false;
    }
  });

  formPesquisa.addEventListener('submit', (e) => {
    e.preventDefault();
    termo = (input.value || '').trim();
    carregar();
  });

  $('limpar').addEventListener('click', () => {
    input.value = '';
    termo = '';
    carregar();
  });

  let espera;
  input.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      termo = input.value.trim();
      carregar();
    }, 300);
  });

  carregar();
})();