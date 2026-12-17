const router = require('express').Router();
const argon2 = require('argon2');
const prisma = require('../config/database');
const { wrap } = require('../utils/async');
const { loginLimiter } = require('../middlewares/rate-limit');
const { autenticado } = require('../middlewares/autenticacao');
const auditoria = require('../services/auditoria.service');
const senhaUtil = require('../utils/senha');
const MAX_FALHAS = 5, BLOQUEIO_MIN = 15;

router.post('/login', loginLimiter, wrap(async (req, res) => {
  const { username, senha } = req.body || {};
  const u = username && senha ? await prisma.usuario.findUnique({ where: { username: String(username) } }) : null;
  // Conta bloqueada: responde o mesmo para senha certa ou errada (não ajuda quem adivinha).
  if (u && u.bloqueadoAte && u.bloqueadoAte > new Date()) {
    const min = Math.ceil((u.bloqueadoAte - new Date()) / 60000);
    return res.status(423).json({ erro: `Conta temporariamente bloqueada por tentativas falhadas. Tente daqui a ${min} minuto(s) ou fale com o administrador.` });
  }
  if (!u || !u.ativo || !(await argon2.verify(u.senhaHash, String(senha)))) {
    if (u) {
      const falhas = u.falhasLogin + 1, bloquear = falhas >= MAX_FALHAS;
      await prisma.usuario.update({ where: { id: u.id }, data: { falhasLogin: bloquear ? 0 : falhas, bloqueadoAte: bloquear ? new Date(Date.now() + BLOQUEIO_MIN * 60000) : null } });
      if (bloquear) await auditoria.registar({ session: { user: { id: u.id } }, ip: req.ip }, 'CONTA_BLOQUEADA', 'Usuario', u.id, `${MAX_FALHAS} falhas seguidas`);
    }
    return res.status(401).json({ erro: 'Credenciais inválidas' });
  }
  if (u.falhasLogin || u.bloqueadoAte) await prisma.usuario.update({ where: { id: u.id }, data: { falhasLogin: 0, bloqueadoAte: null } });
  await new Promise((ok, ko) => req.session.regenerate((e) => (e ? ko(e) : ok())));
  req.session.user = { id: u.id, nome: u.nome, perfil: u.perfil, estabelecimentoId: u.estabelecimentoId };
  await auditoria.registar(req, 'LOGIN', 'Usuario', u.id);
  res.json(req.session.user);
}));
// O próprio utilizador muda a senha (exige a atual).
router.post('/senha', autenticado, wrap(async (req, res) => {
  const { atual, nova } = req.body || {};
  const u = await prisma.usuario.findUnique({ where: { id: req.session.user.id } });
  if (!u || !(await argon2.verify(u.senhaHash, String(atual || '')))) return res.status(400).json({ erro: 'A senha atual está incorreta' });
  senhaUtil.validar(nova, u.username);
  if (await argon2.verify(u.senhaHash, String(nova))) return res.status(400).json({ erro: 'A nova senha tem de ser diferente da atual' });
  await prisma.usuario.update({ where: { id: u.id }, data: { senhaHash: await argon2.hash(String(nova), { type: argon2.argon2id }) } });
  await auditoria.registar(req, 'ALTERAR_SENHA', 'Usuario', u.id);
  res.json({ ok: true });
}));
router.get('/me', autenticado, (req, res) => res.json(req.session.user));
router.post('/logout', autenticado, wrap(async (req, res) => {
  await auditoria.registar(req, 'LOGOUT', 'Usuario', req.session.user.id);
  req.session.destroy(() => res.json({ ok: true }));
}));
module.exports = router;
