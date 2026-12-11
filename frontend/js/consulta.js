(async () => {
  const user = await menu(); // preenche o menu lateral
  const pode = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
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
            </div></td>
          </tr>`).join('')
        : vazio(6,
            termo ? 'Nenhum recluso encontrado' : 'Ainda não há reclusos registados',
            termo ? 'Verifique o nome, código ou nº de processo e tente outra vez.' : 'Registe uma entrada na página Reclusos.');
    } catch (e) {
      if (e.message !== 'Sessão expirada')
        aviso(msgLista, 'Não foi possível carregar a lista: ' + e.message);
    }
  }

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