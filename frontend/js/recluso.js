(async () => {
  const user = await menu();
  const podeDocs = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const $ = (id) => document.getElementById(id);
  const id = new URLSearchParams(location.search).get('id');
  if (!id) { aviso($('erro'), 'Falta o identificador do recluso. Volte à lista e use «Ver ficha».'); return; }
  const TIPO_DOC = { CONDUCAO: 'Mandado de condução', SOLTURA: 'Soltura', GUIA_TRANSFERENCIA: 'Guia de transferência' };
  const rotDoc = (t) => TIPO_DOC[t] || t;
  const link = (d, txt) => podeDocs ? `<a href="/api/ficheiros/documentos/${d.id}" target="_blank" rel="noopener">${esc(txt)}</a>` : esc(txt);

  try {
    const r = await api('/api/reclusos/' + encodeURIComponent(id));
    document.title = `SIGEP - ${r.nome}`;
    $('titulo').textContent = r.nome;
    $('sub').textContent = `Código ${r.codigo}`;
    $('fCodigo').textContent = r.codigo;
    $('fNome').textContent = r.nome;
    const idade = idadeDe(r.dataNascimento);
    $('fNasc').textContent = r.dataNascimento ? `${dataPT(r.dataNascimento)}${idade !== null ? ` (${idade} anos)` : ''}` : '—';
    $('fSituacao').innerHTML = badge('situacao', r.situacao);
    $('fEstab').textContent = r.estabelecimento ? `${r.estabelecimento.nome}${r.estabelecimento.provincia ? ' — ' + r.estabelecimento.provincia : ''}` : '—';
    $('fCela').textContent = r.cela ? `${r.cela.bloco?.nome || '—'} / ${r.cela.codigo}` : 'Sem cela atribuída';
    $('fCriado').textContent = dataHoraPT(r.criadoEm);
    $('fAtualizado').textContent = dataHoraPT(r.atualizadoEm);

    if (r.fotoMime) { $('foto').src = `/api/ficheiros/recluso/${r.id}/foto`; $('foto').hidden = false; $('semFoto').hidden = true; }
    else { $('foto').hidden = true; $('semFoto').hidden = false; }

    document.querySelector('#proc tbody').innerHTML = r.processos.length
      ? r.processos.map((p) => `<tr><td data-label="Número" class="codigo">${esc(p.numero)}</td><td data-label="Tribunal">${esc(p.tribunal || '—')}</td><td data-label="Crime">${esc(p.crime || '—')}</td><td data-label="Pena">${esc(p.pena || '—')}</td></tr>`).join('')
      : vazio(4, 'Sem processos registados', 'Os dados do processo são indicados no registo de entrada.');

    document.querySelector('#hist tbody').innerHTML = r.movimentacoes.length
      ? r.movimentacoes.map((m) => `<tr>
        <td data-label="Data">${esc(dataHoraPT(m.criadoEm))}</td>
        <td data-label="Tipo">${esc(rotulo('tipo', m.tipo))}</td>
        <td data-label="Estado">${badge('estado', m.estado)}</td>
        <td data-label="Registado por">${esc(m.registadoPor?.nome || '—')}</td>
        <td data-label="Confirmado por">${esc(m.aprovadoPor?.nome || '—')}</td>
        <td data-label="Origem/destino">${esc(m.origemDestino || '—')}</td>
        <td data-label="Motivo">${esc(m.motivo || '—')}</td>
        <td data-label="Documentos">${m.documentos.length ? m.documentos.map((d) => link(d, rotDoc(d.tipo))).join('<br>') : '—'}</td></tr>`).join('')
      : vazio(8, 'Sem movimentações', 'Ainda não há registos para este recluso.');

    if (podeDocs) {
      document.querySelector('#docs tbody').innerHTML = r.documentos.length
        ? r.documentos.map((d) => `<tr><td data-label="Tipo">${esc(rotDoc(d.tipo))}</td><td data-label="Ficheiro">${link(d, d.nome)}</td>
          <td data-label="Tamanho">${esc(tamanhoPT(d.tamanho))}</td><td data-label="Carregado em">${esc(dataHoraPT(d.criadoEm))}</td></tr>`).join('')
        : vazio(4, 'Sem documentos', 'Ainda não foram carregados documentos.');
    } else { $('secDocs').hidden = true; }

    $('ficha').hidden = false;
  } catch (e) { if (e.message !== 'Sessão expirada') aviso($('erro'), 'Não foi possível carregar a ficha: ' + e.message); }
})();
