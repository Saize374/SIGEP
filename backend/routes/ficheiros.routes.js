const router = require('express').Router();
const prisma = require('../config/database');
const { wrap, erro, idValido } = require('../utils/async');
const { exigir } = require('../middlewares/permissoes');
const auditoria = require('../services/auditoria.service');

// Ficheiros: sem execução de conteúdo e sem aceder a reclusos de outro estabelecimento.
const seguro = (res) => res.set('Cache-Control', 'private, no-store').set('X-Content-Type-Options', 'nosniff').set('Content-Security-Policy', "default-src 'none'; sandbox");
const doMeuEstab = (req, id) => prisma.recluso.findFirst({ where: { id, estabelecimentoId: req.session.user.estabelecimentoId }, select: { id: true } });

// Fotografia: lida diretamente do PostgreSQL.
router.get('/recluso/:id/foto', wrap(async (req, res) => {
  const r = await prisma.recluso.findFirst({ where: { id: idValido(req.params.id), estabelecimentoId: req.session.user.estabelecimentoId }, select: { fotoMime: true, fotoDados: true } });
  if (!r?.fotoDados) throw erro(404, 'Sem fotografia');
  seguro(res).type(r.fotoMime || 'image/jpeg');
  res.end(Buffer.from(r.fotoDados));
}));

// Fotografias adicionais (lateral esquerda, lateral direita, cicatriz/tatuagem).
const TIPOS_FOTO = { esquerda: 'LATERAL_ESQUERDA', direita: 'LATERAL_DIREITA', marcas: 'CICATRIZ_TATUAGEM' };
router.get('/recluso/:id/foto/:tipo', wrap(async (req, res) => {
  const tipo = TIPOS_FOTO[req.params.tipo];
  if (!tipo) throw erro(404, 'Tipo de fotografia inválido');
  if (req.session.user.perfil === 'CONSULTA') throw erro(403, 'Sem permissão');
  const rid = idValido(req.params.id);
  if (!(await doMeuEstab(req, rid))) throw erro(404, 'Sem fotografia');
  const f = await prisma.fotoRecluso.findUnique({ where: { reclusoId_tipo: { reclusoId: rid, tipo } }, select: { mime: true, dados: true } });
  if (!f?.dados) throw erro(404, 'Sem fotografia');
  seguro(res).type(f.mime || 'image/jpeg');
  res.end(Buffer.from(f.dados));
}));

// Documento: lido do PostgreSQL; a abertura fica na auditoria.
router.get('/documentos/:id', exigir('ADMIN', 'DIRETOR', 'AGENTE'), wrap(async (req, res) => {
  const d = await prisma.documento.findFirst({ where: { id: idValido(req.params.id), recluso: { estabelecimentoId: req.session.user.estabelecimentoId } } });
  if (!d) throw erro(404, 'Documento não encontrado');
  if (!d.dados) throw erro(404, 'Este documento não tem conteúdo guardado (registo antigo). Carregue-o novamente.');
  await auditoria.registar(req, 'VER_DOCUMENTO', 'Documento', d.id);
  // PDF descarrega (não abre no navegador, onde podia correr conteúdo ativo); imagens abrem normalmente.
  seguro(res).set('Content-Disposition', `${d.mime === 'application/pdf' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(d.nome)}`)
    .type(d.mime || 'application/octet-stream');
  res.end(Buffer.from(d.dados));
}));

module.exports = router;
