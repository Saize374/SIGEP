(async () => {
  const user = await menu();
  const pode = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const $ = (id) => document.getElementById(id);
  const f = $('mov'), tb = document.querySelector('#lista tbody'), msg = $('msg'), msgLista = $('msgLista');
  const video = $('video'), canvas = $('canvas'), btnCap = $('capturar'), btnLigar = $('ligar');
  const zonaFoto = $('zonaFoto'), zonaVazia = $('zonaFotoVazia'), zonaPrevia = $('zonaFotoPrevia');
  const fotoInput = $('fotoInput'), fotoPreview = $('fotoPreview');
  const ENTRADA = (t) => ['ENTRADA', 'TRANSFERENCIA_RECEBIDA'].includes(t);
  const SAIDA = (t) => ['SOLTURA', 'TRANSFERENCIA_ENVIADA'].includes(t);
  let stream = null, fotoBlob = null, ligando = false;
  if (!pode) f.hidden = true;

  /* ---------- Fotografia: ficheiro ou câmara ---------- */
  function pararVideo() {
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    video.hidden = true; video.srcObject = null; btnCap.hidden = true;
  }
  function mostrarPrevia(blob) {
    pararVideo();
    fotoBlob = blob;
    if (fotoPreview.src.startsWith('blob:')) URL.revokeObjectURL(fotoPreview.src);
    fotoPreview.src = URL.createObjectURL(blob);
    zonaVazia.hidden = true; zonaPrevia.hidden = false; zonaFoto.hidden = false;
  }
  function limparFoto() {
    pararVideo();
    fotoBlob = null;
    if (fotoPreview.src.startsWith('blob:')) URL.revokeObjectURL(fotoPreview.src);
    fotoPreview.removeAttribute('src');
    zonaVazia.hidden = false; zonaPrevia.hidden = true; zonaFoto.hidden = false;
  }
  function fotoValida(file) {
    if (!file) return false;
    if (!['image/jpeg', 'image/png'].includes(file.type)) { aviso(msg, 'A fotografia tem de ser JPEG ou PNG.'); return false; }
    if (file.size > 5 * 1024 * 1024) { aviso(msg, 'A fotografia não pode ultrapassar 5 MB.'); return false; }
    aviso(msg, ''); return true;
  }
  zonaFoto.addEventListener('click', (e) => { if (!e.target.closest('#removerFoto')) fotoInput.click(); });
  zonaFoto.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fotoInput.click(); } });
  fotoInput.addEventListener('change', () => { const file = fotoInput.files[0]; if (fotoValida(file)) mostrarPrevia(file); fotoInput.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => zonaFoto.addEventListener(ev, (e) => { e.preventDefault(); zonaFoto.classList.add('a-arrastar'); }));
  ['dragleave', 'drop'].forEach((ev) => zonaFoto.addEventListener(ev, (e) => { e.preventDefault(); zonaFoto.classList.remove('a-arrastar'); }));
  zonaFoto.addEventListener('drop', (e) => { const file = e.dataTransfer.files[0]; if (fotoValida(file)) mostrarPrevia(file); });
  $('removerFoto').addEventListener('click', limparFoto);

  async function ligar() {
    if (ligando) return;
    ligando = true; aviso(msg, '');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false });
      video.srcObject = stream; video.hidden = false; btnCap.hidden = false; zonaFoto.hidden = true;
    } catch { aviso(msg, 'Não foi possível abrir a câmara. Permita o acesso à câmara no navegador e use o endereço localhost ou HTTPS.'); }
    finally { ligando = false; }
  }
  function capturar() {
    if (!video.videoWidth) { aviso(msg, 'A câmara ainda não está pronta. Aguarde um instante e tente outra vez.'); return; }
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((b) => { if (b) mostrarPrevia(b); else aviso(msg, 'Não foi possível capturar a fotografia.'); }, 'image/jpeg', 0.85);
  }
  btnCap.addEventListener('click', capturar);
  btnLigar.addEventListener('click', ligar);

  /* ---------- Formulário ---------- */
  function limparSelecao() { f.reclusoId.value = ''; $('selecionado').textContent = ''; }
  function ajustar() {
    const t = f.tipo.value, ent = ENTRADA(t), sai = SAIDA(t);
    $('dadosEntrada').hidden = !ent; $('camSec').hidden = !ent; $('selSec').hidden = !sai; f.nome.required = ent;
    $('docLbl').textContent = { ENTRADA: 'Mandado de condução (obrigatório)', TRANSFERENCIA_RECEBIDA: 'Guia de transferência (opcional)',
      SOLTURA: 'Foto ou documento da soltura (obrigatório)', TRANSFERENCIA_ENVIADA: 'Guia de transferência (opcional)' }[t] || 'Documento';
    f.documento.required = t === 'ENTRADA' || t === 'SOLTURA';
    f.reclusoId.required = sai;
    if (!ent) limparFoto();
    if (!sai) limparSelecao();
  }
  f.tipo.addEventListener('change', ajustar);

  async function carregar() {
    try {
      const q = $('q').value.trim();
      const rs = await api('/api/reclusos?q=' + encodeURIComponent(q));
      aviso(msgLista, '');
      tb.innerHTML = rs.length ? rs.map((r) => `<tr>
        <td data-label="">${r.fotoMime ? `<img class="thumb" alt="Fotografia de ${esc(r.nome)}" src="/api/ficheiros/recluso/${r.id}/foto">` : `<div class="sem-foto" aria-hidden="true">${esc(String(r.nome || '?')[0])}</div>`}</td>
        <td data-label="Código" class="codigo">${esc(r.codigo)}</td><td data-label="Nome">${esc(r.nome)}</td><td data-label="Situação">${badge('situacao', r.situacao)}</td>
        <td data-label="Ações"><div class="acoes">
          <a class="btn btn-linha btn-peq" href="recluso.html?id=${r.id}">Ver ficha</a>
          ${pode && r.situacao === 'PRESENTE' ? `<button type="button" class="btn btn-sec btn-peq" data-id="${r.id}" data-cod="${esc(r.codigo)}" data-nome="${esc(r.nome)}">Escolher para saída</button>` : ''}
          ${user.perfil === 'ADMIN' ? `<button type="button" class="btn btn-perigo btn-peq" data-del="${r.id}" data-cod="${esc(r.codigo)}">Apagar</button>` : ''}
        </div></td></tr>`).join('')
        : vazio(5, q ? 'Nenhum recluso encontrado' : 'Ainda não há reclusos registados', q ? 'Verifique o nome ou o código e tente outra vez.' : 'Registe uma entrada para começar.');
    } catch (e) { if (e.message !== 'Sessão expirada') aviso(msgLista, 'Não foi possível carregar a lista: ' + e.message); }
  }
  tb.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.del) {
      const t = prompt(`Apagar DEFINITIVAMENTE ${d.cod}, com histórico, fotografia e documentos? Escreva o código para confirmar:`);
      if (t === null) return;
      try { await api('/api/reclusos/' + d.del, { method: 'DELETE', body: { codigo: t.trim() } }); aviso(msgLista, 'Recluso apagado.', 'ok'); carregar(); }
      catch (err) { aviso(msgLista, err.message); }
      return;
    }
    if (d.id) {
      if (!SAIDA(f.tipo.value)) { f.tipo.value = 'SOLTURA'; ajustar(); }
      f.reclusoId.value = d.id; $('selecionado').textContent = `${d.cod} - ${d.nome}`;
      aviso(msg, `Recluso escolhido: ${d.cod} - ${d.nome}. Confirme o tipo de saída e preencha o resto.`, 'info');
      f.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
  });
  let espera; $('q').addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(carregar, 250); });

  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const t = f.tipo.value, fd = new FormData();
    if (!t) { aviso(msg, 'Escolha o que quer registar.'); return; }
    if (ENTRADA(t) && !fotoBlob) { aviso(msg, 'Carregue a fotografia do recluso (ou tire-a com a câmara) antes de registar.'); return; }
    if (SAIDA(t) && !f.reclusoId.value) { aviso(msg, 'Escolha um recluso na lista abaixo, com o botão «Escolher para saída».'); return; }
    for (const k of ['tipo', 'nome', 'dataNascimento', 'numeroProcesso', 'crime', 'tribunal', 'reclusoId', 'origemDestino', 'motivo']) if (f[k]) fd.append(k, f[k].value);
    if (ENTRADA(t)) fd.append('foto', fotoBlob, fotoBlob.name || 'foto.jpg');
    if (f.documento.files[0]) fd.append('documento', f.documento.files[0]);
    const botao = $('registar'); botao.disabled = true; botao.textContent = 'A registar...';
    try {
      await api('/api/movimentacoes', { method: 'POST', body: fd });
      f.reset(); limparFoto(); limparSelecao(); ajustar();
      aviso(msg, 'Movimentação registada. Aguarda confirmação de outro utilizador.', 'ok'); carregar();
    } catch (e) { aviso(msg, e.message); }
    finally { botao.disabled = false; botao.textContent = 'Registar movimentação'; }
  });
  carregar();
})();
