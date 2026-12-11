(async () => {
  const user = await menu();
  const pode = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const $ = (id) => document.getElementById(id);
  const f = $('mov'), msg = $('msg');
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
  let M = { entrada: [], saida: [], permitidos: {} };
  try { M = await carregarMotivos(); } catch (e) { if (e.message !== 'Sessão expirada') aviso(msg, 'Não foi possível carregar a lista de motivos: ' + e.message); }
  const SEM_DOC = ['EVASAO', 'OBITO']; // não há documento de soltura

  // Preenche o motivo conforme o tipo (as transferências têm motivo fixo e não mostram a lista).
  function preencherMotivos() {
    const t = f.tipo.value, perm = M.permitidos[t] || [];
    const lista = (SAIDA(t) ? M.saida : M.entrada).filter((m) => perm.includes(m.codigo));
    const fixo = perm.length === 1;
    $('cxMotivoTipo').hidden = fixo; f.motivoTipo.required = !!t && !fixo;
    f.motivoTipo.innerHTML = (fixo ? '' : '<option value="">Escolha o motivo...</option>')
      + lista.map((m) => `<option value="${esc(m.codigo)}">${esc(m.rotulo)}</option>`).join('');
    if (fixo) f.motivoTipo.value = perm[0];
  }
  // Pena: para entrada só se for condenado; para saída é opcional (se foi julgado).
  function ajustarPena() {
    const t = f.tipo.value, ent = ENTRADA(t);
    const ver = !!t && (ent ? f.regime.value === 'CONDENADO' : true);
    $('cxPena').hidden = !ver;
    $('lblPena').textContent = ent ? 'Pena aplicada (julgado/condenado)' : 'Pena (se foi julgado)';
    $('ajudaPena').textContent = ent
      ? 'Indique a pena da sentença, por exemplo «8 anos de prisão maior». Fica guardada no processo e neste registo.'
      : 'Opcional. Indique a pena aplicada ou a cumprir, se o recluso foi julgado.';
    if (!ver) f.pena.value = '';
  }
  function ajustarDoc() {
    const t = f.tipo.value, semDoc = SEM_DOC.includes(f.motivoTipo.value);
    $('docLbl').textContent = { ENTRADA: 'Mandado de condução (obrigatório)', TRANSFERENCIA_RECEBIDA: 'Guia de transferência (opcional)',
      SOLTURA: semDoc ? 'Auto de evasão ou certidão de óbito (opcional)' : 'Foto ou documento da soltura (obrigatório)', TRANSFERENCIA_ENVIADA: 'Guia de transferência (opcional)' }[t] || 'Documento';
    f.documento.required = t === 'ENTRADA' || (t === 'SOLTURA' && !semDoc);
  }
  function ajustar() {
    const t = f.tipo.value, ent = ENTRADA(t), sai = SAIDA(t);
    $('dadosEntrada').hidden = !ent; $('camSec').hidden = !ent; $('selSec').hidden = !sai; f.nome.required = ent; f.sexo.required = ent;
    $('secMotivo').hidden = !t;
    $('tMotivo').textContent = ent ? 'Motivo da entrada' : 'Motivo da saída';
    $('lblMotivoTipo').textContent = ent ? 'Motivo da entrada' : 'Motivo da saída';
    $('ajudaMotivo').textContent = t ? (M.permitidos[t]?.length === 1 ? 'Nas transferências o motivo é automático. Pode acrescentar um detalhe.' : 'Escolha o motivo. O detalhe é só para explicar melhor.') : '';
    f.reclusoId.required = sai;
    preencherMotivos(); ajustarPena(); ajustarDoc();
    if (!ent) limparFoto();
    if (!sai) limparSelecao();
  }
  f.motivoTipo.addEventListener('change', ajustarDoc);
  f.regime.addEventListener('change', ajustarPena);
  f.tipo.addEventListener('change', ajustar);

  // Se vier de «Consultar reclusos» com ?reclusoId=...&cod=...&nome=..., preenche automaticamente
  const params = new URLSearchParams(location.search);
  const rid = params.get('reclusoId');
  if (rid) {
    f.tipo.value = 'SOLTURA';
    ajustar();
    f.reclusoId.value = rid;
    $('selecionado').textContent = `${params.get('cod') || rid} - ${params.get('nome') || ''}`;
    aviso(msg, `Recluso escolhido: ${params.get('cod') || rid} - ${params.get('nome') || ''}. Confirme o tipo de saída e preencha o resto.`, 'info');
  } else {
    ajustar();
  }

  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const t = f.tipo.value, fd = new FormData();
    if (!t) { aviso(msg, 'Escolha o que quer registar.'); return; }
    if (ENTRADA(t) && !fotoBlob) { aviso(msg, 'Carregue a fotografia do recluso (ou tire-a com a câmara) antes de registar.'); return; }
    if (SAIDA(t) && !f.reclusoId.value) { aviso(msg, 'Escolha um recluso na página «Consultar reclusos» e use «Registar saída».'); return; }
    for (const k of ['tipo', 'nome', 'dataNascimento', 'sexo', 'estrangeiro', 'regime', 'numeroProcesso', 'crime', 'tribunal', 'reclusoId', 'origemDestino', 'motivoTipo', 'motivo', 'pena']) if (f[k]) fd.append(k, f[k].value);
    if (ENTRADA(t)) fd.append('foto', fotoBlob, fotoBlob.name || 'foto.jpg');
    if (f.documento.files[0]) fd.append('documento', f.documento.files[0]);
    const botao = $('registar'); botao.disabled = true; botao.textContent = 'A registar...';
    try {
      await api('/api/movimentacoes', { method: 'POST', body: fd });
      f.reset(); limparFoto(); limparSelecao(); ajustar();
      aviso(msg, 'Movimentação registada. Já conta no total.', 'ok');
    } catch (e) { aviso(msg, e.message); }
    finally { botao.disabled = false; botao.textContent = 'Registar movimentação'; }
  });
})();