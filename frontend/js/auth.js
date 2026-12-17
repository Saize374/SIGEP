const form = document.getElementById('f'), erro = document.getElementById('e'), botao = document.getElementById('entrar');
const senha = document.getElementById('senha'), ver = document.getElementById('ver');

ver.addEventListener('click', () => {
  const mostrar = senha.type === 'password';
  senha.type = mostrar ? 'text' : 'password';
  ver.textContent = mostrar ? 'Esconder' : 'Mostrar';
  ver.setAttribute('aria-pressed', String(mostrar));
});

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const dados = Object.fromEntries(new FormData(form));
  if (!dados.username.trim() || !dados.senha) { aviso(erro, 'Escreva o utilizador e a senha.'); return; }
  botao.disabled = true; botao.textContent = 'A entrar...'; aviso(erro, '');
  try { await api('/api/auth/login', { method: 'POST', body: dados }); location.href = 'dashboard.html'; }
  catch (e) { aviso(erro, e.message); botao.disabled = false; botao.textContent = 'Entrar'; senha.focus(); }
});
