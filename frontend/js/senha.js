(async () => {
  await menu();
  const f = document.getElementById('formSenha'), msg = document.getElementById('msg'), b = document.getElementById('gravar');
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (f.nova.value !== f.confirmar.value) { aviso(msg, 'As duas senhas novas não são iguais.'); return; }
    b.disabled = true;
    try {
      await api('/api/auth/senha', { method: 'POST', body: { atual: f.atual.value, nova: f.nova.value } });
      f.reset(); aviso(msg, 'Senha alterada com sucesso.', 'ok');
    } catch (e) { aviso(msg, e.message); }
    finally { b.disabled = false; }
  });
})();
