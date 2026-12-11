const router = require('express').Router();
const prisma = require('../config/database');
const { wrap, erro, idValido } = require('../utils/async');
const { exigir } = require('../middlewares/permissoes');
const auditoria = require('../services/auditoria.service');

// Fotografia: lida diretamente do PostgreSQL.
router.get('/recluso/:id/foto', wrap(async (req, res) => {
  const r = await prisma.recluso.findUnique({ where: { id: idValido(req.params.id) }, select: { fotoMime: true, fotoDados: true } });
  if (!r?.fotoDados) throw erro(404, 'Sem fotografia');
  res.set('Cache-Control', 'private, no-store').set('X-Content-Type-Options', 'nosniff').type(r.fotoMime || 'image/jpeg');
  res.end(Buffer.from(r.fotoDados));
}));

// Documento: lido do PostgreSQL; a abertura fica na auditoria.
router.get('/documentos/:id', exigir('ADMIN', 'DIRETOR', 'AGENTE'), wrap(async (req, res) => {
  const d = await prisma.documento.findUnique({ where: { id: idValido(req.params.id) } });
  if (!d) throw erro(404, 'Documento não encontrado');
  if (!d.dados) throw erro(404, 'Este documento não tem conteúdo guardado (registo antigo). Carregue-o novamente.');
  await auditoria.registar(req, 'VER_DOCUMENTO', 'Documento', d.id);
  res.set('Cache-Control', 'private, no-store').set('X-Content-Type-Options', 'nosniff')
    .set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(d.nome)}`)
    .type(d.mime || 'application/octet-stream');
  res.end(Buffer.from(d.dados));
}));

module.exports = router;
