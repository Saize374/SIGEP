(async () => {
  const user = await menu();
  const pode = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(user.perfil);
  const $ = (id) => document.getElementById(id);
  const f = $('mov'), msg = $('msg');
  const video = $('video'), canvas = $('canvas'), btnCap = $('capturar'), btnFechar = $('fecharCam');
  const ENTRADA = (t) => ['ENTRADA', 'TRANSFERENCIA_RECEBIDA'].includes(t);
  const SAIDA = (t) => ['SOLTURA', 'TRANSFERENCIA_ENVIADA'].includes(t);
  let stream = null, slotCamara = null, ligando = false;
  if (!pode) f.hidden = true;

  /* ---------- Fotografias: 4 espaços (frente, esquerda, direita, cicatrizes/tatuagens) ---------- */
  const ICONE_UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4m0 0L8 8m4-4 4 4"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';
  const SLOTS = [
    { campo: 'foto', titulo: 'Frente', obrig: true },
    { campo: 'fotoEsquerda', titulo: 'Lado esquerdo', obrig: true },
    { campo: 'fotoDireita', titulo: 'Lado direito', obrig: true },
    { campo: 'fotoMarcas', titulo: 'Cicatrizes / tatuagens', obrig: false },
  ];
  function pararVideo() {
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    video.hidden = true; video.srcObject = null; btnCap.hidden = true; btnFechar.hidden = true; slotCamara = null;
  }
  function fotoValida(file) {
    if (!file) return false;
    if (!['image/jpeg', 'image/png'].includes(file.type)) { aviso(msg, 'A fotografia tem de ser JPEG ou PNG.'); return false; }
    if (file.size > 5 * 1024 * 1024) { aviso(msg, 'A fotografia não pode ultrapassar 5 MB.'); return false; }
    aviso(msg, ''); return true;
  }
  const slots = SLOTS.map((cfg) => {
    const el = document.createElement('figure'); el.className = 'foto-slot';
    el.innerHTML = `<figcaption class="${cfg.obrig ? 'obrig' : ''}">${esc(cfg.titulo)}${cfg.obrig ? '' : ' (opcional)'}</figcaption>
      <div class="zona-foto zona-peq" tabindex="0" role="button" aria-label="Carregar fotografia: ${esc(cfg.titulo)}">
        <input type="file" accept="image/jpeg,image/png" hidden>
        <div class="zona-foto-vazia">${ICONE_UP}<strong>Carregar ou arrastar</strong><span>JPEG ou PNG, até 5 MB</span></div>
        <div class="zona-foto-previa" hidden><img alt="Pré-visualização: ${esc(cfg.titulo)}"></div>
      </div>
      <div class="foto-acoes"><button type="button" class="btn btn-sec btn-peq b-cam">Câmara</button><button type="button" class="btn btn-perigo btn-peq b-rem" hidden>Remover</button></div>`;
    const zona = el.querySelector('.zona-foto'), input = el.querySelector('input'), vazia = el.querySelector('.zona-foto-vazia');
    const previa = el.querySelector('.zona-foto-previa'), img = el.querySelector('img'), bRem = el.querySelector('.b-rem');
    const slot = { ...cfg, blob: null };
    slot.definir = (blob) => {
      if (slotCamara === slot) pararVideo();
      slot.blob = blob; if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
      img.src = URL.createObjectURL(blob); vazia.hidden = true; previa.hidden = false; bRem.hidden = false;
    };
    slot.limpar = () => {
      if (slotCamara === slot) pararVideo();
      slot.blob = null; if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
      img.removeAttribute('src'); vazia.hidden = false; previa.hidden = true; bRem.hidden = true;
    };
    zona.addEventListener('click', () => input.click());
    zona.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('change', () => { const file = input.files[0]; if (fotoValida(file)) slot.definir(file); input.value = ''; });
    ['dragenter', 'dragover'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.add('a-arrastar'); }));
    ['dragleave', 'drop'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.remove('a-arrastar'); }));
    zona.addEventListener('drop', (e) => { const file = e.dataTransfer.files[0]; if (fotoValida(file)) slot.definir(file); });
    bRem.addEventListener('click', slot.limpar);
    el.querySelector('.b-cam').addEventListener('click', () => ligar(slot));
    $('fotosGrelha').appendChild(el);
    return slot;
  });
  const limparFotos = () => { pararVideo(); slots.forEach((s) => s.limpar()); };

  async function ligar(slot) {
    if (ligando) return;
    if (stream) { slotCamara = slot; return; } // câmara já aberta: só muda o espaço de destino
    ligando = true; aviso(msg, '');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false });
      slotCamara = slot; video.srcObject = stream; video.hidden = false; btnCap.hidden = false; btnFechar.hidden = false;
      btnCap.textContent = 'Tirar fotografia';
    } catch { aviso(msg, 'Não foi possível abrir a câmara. Permita o acesso à câmara no navegador e use o endereço localhost ou HTTPS.'); }
    finally { ligando = false; }
  }
  function capturar() {
    if (!video.videoWidth) { aviso(msg, 'A câmara ainda não está pronta. Aguarde um instante e tente outra vez.'); return; }
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    const destino = slotCamara;
    canvas.toBlob((b) => { if (b && destino) destino.definir(b); else aviso(msg, 'Não foi possível capturar a fotografia.'); }, 'image/jpeg', 0.85);
  }
  btnCap.addEventListener('click', capturar);
  btnFechar.addEventListener('click', pararVideo);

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
  // Campos de julgamento (só se for condenado) e pena de saída (opcional, se foi julgado).
  function marcarObrigatorios() {
    const ent = ENTRADA(f.tipo.value), cond = ent && f.regime.value === 'CONDENADO';
    f.querySelectorAll('[data-ent]').forEach((el) => { el.required = ent; });
    f.querySelectorAll('[data-cond]').forEach((el) => {
      const cx = $('cx_' + el.id); if (cx) cx.hidden = !cond;
      el.required = cond && ['dataJulgamento', 'autoridadeJulgou', 'penaPrisao'].includes(el.id);
      const lb = cx && cx.querySelector('label'); if (lb) lb.classList.toggle('obrig', el.required);
      if (!cond) el.value = '';
    });
  }
  function ajustarPena() {
    const t = f.tipo.value, ver = SAIDA(t);
    $('cxPena').hidden = !ver;
    $('lblPena').textContent = 'Pena (se foi julgado)';
    $('ajudaPena').textContent = 'Opcional. Indique a pena aplicada ou a cumprir, se o recluso foi julgado.';
    if (!ver) f.pena.value = '';
    marcarObrigatorios();
  }
  function ajustarDoc() {
    const t = f.tipo.value, semDoc = SEM_DOC.includes(f.motivoTipo.value);
    $('docLbl').textContent = { ENTRADA: 'Mandado de condução (obrigatório)', TRANSFERENCIA_RECEBIDA: 'Guia de transferência (opcional)',
      SOLTURA: semDoc ? 'Auto de evasão ou certidão de óbito (opcional)' : 'Foto ou documento da soltura (obrigatório)', TRANSFERENCIA_ENVIADA: 'Guia de transferência (opcional)' }[t] || 'Documento';
    f.documento.required = t === 'ENTRADA' || (t === 'SOLTURA' && !semDoc);
    $('docLbl').classList.toggle('obrig', f.documento.required);
  }
  function ajustar() {
    const t = f.tipo.value, ent = ENTRADA(t), sai = SAIDA(t);
    $('dadosEntrada').hidden = !ent; $('camSec').hidden = !ent; $('selSec').hidden = !sai;
    marcarObrigatorios();
    $('secMotivo').hidden = !t;
    $('tMotivo').textContent = ent ? 'Motivo da entrada' : 'Motivo da saída';
    $('lblMotivoTipo').textContent = ent ? 'Motivo da entrada' : 'Motivo da saída';
    $('ajudaMotivo').textContent = t ? (M.permitidos[t]?.length === 1 ? 'Nas transferências o motivo é automático. Pode acrescentar um detalhe.' : 'Escolha o motivo. O detalhe é só para explicar melhor.') : '';
    f.reclusoId.required = sai;
    preencherMotivos(); ajustarPena(); ajustarDoc();
    if (!ent) limparFotos();
    if (!sai) limparSelecao();
  }
  const hoje = new Date().toISOString().slice(0, 10);
  ['dataNascimento', 'dataDetencao', 'dataJulgamento'].forEach((k) => { f[k].max = hoje; });
  f.dataNascimento.addEventListener('input', () => { const i = f.dataNascimento.value ? idadeDe(f.dataNascimento.value) : null; f.idadeCalc.value = i === null ? '' : `${i} anos`; });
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
    if (ENTRADA(t)) {
      const falta = slots.filter((x) => x.obrig && !x.blob).map((x) => x.titulo.toLowerCase());
      if (falta.length) { aviso(msg, 'Faltam fotografias obrigatórias: ' + falta.join(', ') + '.'); return; }
      if (!f.pai.value.trim() && !f.mae.value.trim()) { aviso(msg, 'Indique pelo menos o nome do pai ou da mãe.'); f.pai.focus(); return; }
    }
    if (SAIDA(t) && !f.reclusoId.value) { aviso(msg, 'Escolha um recluso na página «Consultar reclusos» e use «Registar saída».'); return; }
    for (const el of f.elements) {
      if (!el.name || el.type === 'file' || el.name === 'idadeCalc' || el.tagName === 'BUTTON') continue;
      fd.append(el.name, el.value);
    }
    if (ENTRADA(t)) slots.forEach((x) => { if (x.blob) fd.append(x.campo, x.blob, x.blob.name || x.campo + '.jpg'); });
    if (f.documento.files[0]) fd.append('documento', f.documento.files[0]);
    const botao = $('registar'); botao.disabled = true; botao.textContent = 'A registar...';
    try {
      await api('/api/movimentacoes', { method: 'POST', body: fd });
      f.reset(); limparFotos(); limparSelecao(); f.idadeCalc.value = ''; ajustar();
      aviso(msg, 'Movimentação registada. Já conta no total.', 'ok');
    } catch (e) { aviso(msg, e.message); }
    finally { botao.disabled = false; botao.textContent = 'Registar movimentação'; }
  });
})();