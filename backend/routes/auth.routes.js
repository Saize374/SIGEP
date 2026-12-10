const router = require('express').Router();
const argon2 = require('argon2');
const prisma = require('../config/database');
const { wrap } = require('../utils/async');
const { loginLimiter } = require('../middlewares/rate-limit');
const { autenticado } = require('../middlewares/autenticacao');
const auditoria = require('../services/auditoria.service');

router.post('/login', loginLimiter, wrap(async (req, res) => {
  const { username, senha } = req.body || {};
  const u = username && senha ? await prisma.usuario.findUnique({ where: { username: String(username) } }) : null;
  if (!u || !u.ativo || !(await argon2.verify(u.senhaHash, String(senha)))) return res.status(401).json({ erro: 'Credenciais inválidas' });
  await new Promise((ok, ko) => req.session.regenerate((e) => (e ? ko(e) : ok())));
  req.session.user = { id: u.id, nome: u.nome, perfil: u.perfil, estabelecimentoId: u.estabelecimentoId };
  await auditoria.registar(req, 'LOGIN', 'Usuario', u.id);
  res.json(req.session.user);
}));
router.get('/me', autenticado, (req, res) => res.json(req.session.user));
router.post('/logout', autenticado, wrap(async (req, res) => {
  await auditoria.registar(req, 'LOGOUT', 'Usuario', req.session.user.id);
  req.session.destroy(() => res.json({ ok: true }));
}));
module.exports = router;
