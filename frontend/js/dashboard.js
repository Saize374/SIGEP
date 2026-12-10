(async () => {
  const $ = (id) => document.getElementById(id);
  try {
    const u = await menu();
    const h = new Date().getHours();
    const saudacao = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const primeiro = String(u.nome || '').trim().split(/\s+/)[0];
    $('saudacao').textContent = `${saudacao}, ${primeiro}`;
    $('data').textContent = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    const d = await api('/api/dashboard');
    const podeRegistar = ['ADMIN', 'DIRETOR', 'AGENTE'].includes(u.perfil);
    $('presentes').textContent = d.presentes;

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
      + '<a class="btn btn-sec" href="reclusos.html">Consultar reclusos</a>'
      + '<a class="btn btn-sec" href="movimentacoes.html">Ver movimentações</a>';
    $('conteudo-dados').hidden = false;
  } catch (e) {
    if (e.message !== 'Sessão expirada') aviso($('erro'), 'Não foi possível carregar o painel: ' + e.message);
  }
})();
