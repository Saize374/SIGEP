const router = require('express').Router();
const argon2 = require('argon2');
const prisma = require('../config/database');
const { wrap, erro, idValido } = require('../utils/async');
const { exigir } = require('../middlewares/permissoes');
const auditoria = require('../services/auditoria.service');
const rem = require('../services/remocoes.service');
router.use(exigir('ADMIN'));
router.get('/', wrap(async (req, res) =>
  res.json(await prisma.usuario.findMany({ orderBy: { id: 'asc' }, select: { id: true, nome: true, username: true, perfil: true, ativo: true } }))));
router.post('/', wrap(async (req, res) => {
  const { nome, username, perfil, senha } = req.body || {};
  if (!nome?.trim() || !/^[a-z0-9._-]{3,30}$/.test(username || '')) throw erro(400, 'Nome e utilizador (3 a 30 caracteres: minúsculas, números, . _ -) obrigatórios');
  if (!['ADMIN', 'DIRETOR', 'AGENTE', 'CONSULTA'].includes(perfil)) throw erro(400, 'Perfil inválido');
  if (!senha || senha.length < 10) throw erro(400, 'A senha deve ter pelo menos 10 caracteres');
  if (await prisma.usuario.findUnique({ where: { username } })) throw erro(409, 'Esse utilizador já existe');
  const u = await prisma.usuario.create({ data: { nome: nome.trim(), username, perfil, senhaHash: await argon2.hash(senha, { type: argon2.argon2id }), estabelecimentoId: req.session.user.estabelecimentoId }, select: { id: true } });
  await auditoria.registar(req, 'CRIAR_UTILIZADOR', 'Usuario', u.id, username);
  res.status(201).json(u);
}));
router.patch('/:id/ativo', wrap(async (req, res) => {
  const u = await rem.alterarAtivo(idValido(req.params.id), !!req.body?.ativo, req.session.user);
  await auditoria.registar(req, req.body?.ativo ? 'ATIVAR_UTILIZADOR' : 'DESATIVAR_UTILIZADOR', 'Usuario', u.id, u.username);
  res.json({ ok: true });
}));
router.delete('/:id', wrap(async (req, res) => {
  const u = await rem.apagarUsuario(idValido(req.params.id), req.session.user);
  await auditoria.registar(req, 'APAGAR_UTILIZADOR', 'Usuario', u.id, `${u.username} (${u.perfil})`);
  res.json({ ok: true });
}));
module.exports = router;
