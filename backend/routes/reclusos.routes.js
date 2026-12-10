const router = require('express').Router();
const prisma = require('../config/database');
const { wrap, erro, idValido } = require('../utils/async');
const { exigir } = require('../middlewares/permissoes');
const auditoria = require('../services/auditoria.service');
const rem = require('../services/remocoes.service');

router.get('/', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const where = q ? { OR: [{ nome: { contains: q, mode: 'insensitive' } }, { codigo: { contains: q, mode: 'insensitive' } }] } : {};
  res.json(await prisma.recluso.findMany({ where, orderBy: { id: 'desc' }, take: 100,
    select: { id: true, codigo: true, nome: true, situacao: true, fotoMime: true } }));
}));

// Ficha individual completa. Os bytes da foto e dos documentos NUNCA vão neste JSON (são servidos em /api/ficheiros).
router.get('/:id', wrap(async (req, res) => {
  const r = await prisma.recluso.findUnique({
    where: { id: idValido(req.params.id) },
    select: {
      id: true, codigo: true, nome: true, dataNascimento: true, situacao: true, criadoEm: true, atualizadoEm: true,
      fotoNome: true, fotoMime: true,
      estabelecimento: { select: { nome: true, provincia: true } },
      cela: { select: { codigo: true, bloco: { select: { nome: true } } } },
      processos: { orderBy: { id: 'asc' }, select: { id: true, numero: true, tribunal: true, crime: true, pena: true } },
      documentos: { orderBy: { criadoEm: 'desc' }, select: { id: true, tipo: true, nome: true, mime: true, tamanho: true, criadoEm: true, movimentacaoId: true } },
      movimentacoes: {
        orderBy: { criadoEm: 'desc' },
        select: {
          id: true, tipo: true, estado: true, origemDestino: true, motivo: true, criadoEm: true, confirmadoEm: true,
          registadoPor: { select: { nome: true } },
          aprovadoPor: { select: { nome: true } },
          documentos: { select: { id: true, tipo: true, nome: true } },
        },
      },
    },
  });
  if (!r) throw erro(404, 'Recluso não encontrado');
  res.json(r);
}));

router.delete('/:id', exigir('ADMIN'), wrap(async (req, res) => {
  const r = await rem.apagarRecluso(idValido(req.params.id), String(req.body?.codigo || ''));
  await auditoria.registar(req, 'APAGAR_RECLUSO', 'Recluso', r.id, JSON.stringify({ codigo: r.codigo, nome: r.nome, situacao: r.situacao }));
  res.json({ ok: true });
}));

module.exports = router;
