(async () => {
  const $ = (id) => document.getElementById(id);
  try {
    const u = await menu();
    const h = new Date().getHours();
    const saudacao = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const primeiro = String(u.nome || '').trim().split(/\s+/)[0];
    $('saudacao').textContent = `${saudacao}, ${primeiro}`;
    $('data').textContent = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const podeRegistar = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(u.perfil);
    async function carregar() {
    const d = await api('/api/dashboard');
    $('presentes').textContent = d.presentes;
    const cx = (rot, n) => `<div class="total-cx"><span class="rot">${esc(rot)}</span><span class="num">${esc(n)}</span><span class="pct">${d.presentes ? Math.round((n / d.presentes) * 100) + '% do total' : '—'}</span></div>`;
    const T = d.totais || {};
    $('tRegime').innerHTML = cx('Preventivos', T.preventivos ?? 0) + cx('Condenados', T.condenados ?? 0);
    $('tNac').innerHTML = cx('Nacionais', T.nacionais ?? 0) + cx('Estrangeiros', T.estrangeiros ?? 0);
    $('tSexo').innerHTML = cx('Masculinos', T.masculinos ?? 0) + cx('Femininos', T.femininos ?? 0);

    $('cxPendentes').hidden = true; // sem confirmação não há pendentes

    const linhas = [
      ['', 'Total no início do mês', d.totalInicioMes],
      ['mais', 'Entradas', '+' + d.entradas],
      ['mais', 'Transferências recebidas', '+' + d.transfRecebidas],
      ['menos', 'Solturas', '−' + d.solturas],
      ['menos', 'Transferências enviadas', '−' + d.transfEnviadas],
    ];
    $('livro').innerHTML = linhas.map(([c, t, v]) => `<li class="${c}"><span>${esc(t)}</span><span class="valor">${esc(v)}</span></li>`).join('')
      + `<li class="total"><span>Presentes agora</span><span class="valor">${esc(d.presentes)}</span></li>`;

    $('atalhos').innerHTML = (podeRegistar ? '<a class="btn" href="reclusos.html">Registar entrada ou saída</a>' : '')
      + '<a class="btn btn-sec" href="consulta.html">Consultar reclusos</a>'
      + '<a class="btn btn-sec" href="movimentacoes.html">Ver movimentações</a>';
    $('conteudo-dados').hidden = false;
    }
    await carregar();
    // Atualiza sozinho: os totais acompanham os registos feitos noutros postos.
    setInterval(() => { if (!document.hidden) carregar().catch(() => {}); }, 30000);

  } catch (e) {
    if (e.message !== 'Sessão expirada') aviso($('erro'), 'Não foi possível carregar o painel: ' + e.message);
  }
})();