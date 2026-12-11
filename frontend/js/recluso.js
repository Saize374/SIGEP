(async () => {
  const user = await menu();
  try { await carregarMotivos(); } catch { /* mostra os códigos */ }
  const podeEditar = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const podeDocs = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const $ = (id) => document.getElementById(id);
  const id = new URLSearchParams(location.search).get('id');
  if (!id) { aviso($('erro'), 'Falta o identificador do recluso. Volte à lista e use «Ver ficha».'); return; }
  const TIPO_DOC = { CONDUCAO: 'Mandado de condução', SOLTURA: 'Soltura', GUIA_TRANSFERENCIA: 'Guia de transferência' };
  const rotDoc = (t) => TIPO_DOC[t] || t;
  const link = (d, txt) => podeDocs ? `<a href="/api/ficheiros/documentos/${d.id}" target="_blank" rel="noopener">${esc(txt)}</a>` : esc(txt);

  function prepararJuridico(r) {
    const f = $('formJuridico'), msg = $('msgJ');
    f.hidden = false;
    f.regime.value = r.regime;
    f.processoId.innerHTML = r.processos.map((p) => `<option value="${p.id}">${esc(p.numero)}${p.crime ? ' — ' + esc(p.crime) : ''}</option>`).join('')
      + '<option value="">Novo processo...</option>';
    const mostrar = () => {
      const cond = f.regime.value === 'CONDENADO', novo = !f.processoId.value;
      $('cxJPena').hidden = !cond; $('cxJProc').hidden = !cond; $('cxJNum').hidden = !(cond && novo); $('cxJTrib').hidden = !(cond && novo);
      f.pena.required = cond;
    };
    const atual = r.processos.find((p) => p.pena);
    if (atual) { f.processoId.value = atual.id; f.pena.value = atual.pena; }
    f.regime.addEventListener('change', mostrar); f.processoId.addEventListener('change', () => { const p = r.processos.find((x) => String(x.id) === f.processoId.value); f.pena.value = p?.pena || ''; mostrar(); });
    mostrar();
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const b = $('gravarJ'); b.disabled = true;
      try {
        await api(`/api/reclusos/${r.id}/situacao-juridica`, { method: 'PATCH', body: { regime: f.regime.value, processoId: f.processoId.value, pena: f.pena.value, numero: f.numero.value, tribunal: f.tribunal.value } });
        aviso(msg, 'Guardado.', 'ok');
        setTimeout(() => location.reload(), 900);
      } catch (e) { aviso(msg, e.message); b.disabled = false; }
    });
  }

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
    $('fSexo').textContent = rotulo('sexo', r.sexo);
    $('fNac').textContent = r.estrangeiro ? 'Estrangeiro' : 'Nacional';
    $('fRegime').innerHTML = badge('regime', r.regime);
    if (podeEditar && r.situacao === 'PRESENTE') {
      $('btnSaida').href = `reclusos.html?reclusoId=${r.id}&cod=${encodeURIComponent(r.codigo)}&nome=${encodeURIComponent(r.nome)}`;
      $('acoesFicha').hidden = false;
    }
    $('fEstab').textContent = r.estabelecimento ? `${r.estabelecimento.nome}${r.estabelecimento.provincia ? ' — ' + r.estabelecimento.provincia : ''}` : '—';
    $('fCela').textContent = r.cela ? `${r.cela.bloco?.nome || '—'} / ${r.cela.codigo}` : 'Sem cela atribuída';
    $('fCriado').textContent = dataHoraPT(r.criadoEm);
    $('fAtualizado').textContent = dataHoraPT(r.atualizadoEm);

    // Apagar recluso (só Administrador). O servidor exige o código do recluso como confirmação.
    if (user.perfil === 'ADMIN') {
      const caixa = $('acoesFicha');
      const apagar = document.createElement('button');
      apagar.type = 'button'; apagar.className = 'btn btn-perigo'; apagar.textContent = 'Apagar recluso';
      apagar.addEventListener('click', async () => {
        const escrito = prompt(
          `Apagar definitivamente o recluso ${r.codigo} - ${r.nome}?\n\n` +
          'Esta ação não pode ser desfeita e remove também a fotografia, os processos, as movimentações e os documentos.\n\n' +
          `Para confirmar, escreva o código do recluso: ${r.codigo}`);
        if (escrito === null) return; // cancelou
        if (escrito.trim() !== r.codigo) { aviso($('erro'), 'O código escrito não corresponde. O recluso não foi apagado.'); window.scrollTo({ top: 0 }); return; }
        apagar.disabled = true;
        try {
          await api('/api/reclusos/' + encodeURIComponent(r.id), { method: 'DELETE', body: { codigo: r.codigo } });
          location.href = 'consulta.html';
        } catch (e) {
          if (e.message !== 'Sessão expirada') aviso($('erro'), 'Não foi possível apagar: ' + e.message);
          apagar.disabled = false; window.scrollTo({ top: 0 });
        }
      });
      caixa.appendChild(apagar);
      caixa.hidden = false;
    }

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
        <td data-label="Motivo / pena">${motivoTexto(m)}</td>
        <td data-label="Documentos">${m.documentos.length ? m.documentos.map((d) => link(d, rotDoc(d.tipo))).join('<br>') : '—'}</td></tr>`).join('')
      : vazio(8, 'Sem movimentações', 'Ainda não há registos para este recluso.');

    if (podeDocs) {
      document.querySelector('#docs tbody').innerHTML = r.documentos.length
        ? r.documentos.map((d) => `<tr><td data-label="Tipo">${esc(rotDoc(d.tipo))}</td><td data-label="Ficheiro">${link(d, d.nome)}</td>
          <td data-label="Tamanho">${esc(tamanhoPT(d.tamanho))}</td><td data-label="Carregado em">${esc(dataHoraPT(d.criadoEm))}</td></tr>`).join('')
        : vazio(4, 'Sem documentos', 'Ainda não foram carregados documentos.');
    } else { $('secDocs').hidden = true; }

    if (podeEditar) prepararJuridico(r);
    $('ficha').hidden = false;
  } catch (e) { if (e.message !== 'Sessão expirada') aviso($('erro'), 'Não foi possível carregar a ficha: ' + e.message); }
})();