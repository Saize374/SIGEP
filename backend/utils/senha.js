const { erro } = require('./async');
// Regras de senha: mínimo 10 caracteres, com letras e números, e não pode ser o próprio nome de utilizador.
exports.validar = (senha, username = '') => {
  const s = String(senha || '');
  if (s.length < 10) throw erro(400, 'A senha deve ter pelo menos 10 caracteres');
  if (s.length > 200) throw erro(400, 'A senha é demasiado longa');
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) throw erro(400, 'A senha deve ter letras e números');
  if (username && s.toLowerCase().includes(String(username).toLowerCase())) throw erro(400, 'A senha não pode conter o nome de utilizador');
};
