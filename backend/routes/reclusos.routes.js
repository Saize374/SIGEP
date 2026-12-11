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
    select: { id: true, codigo: true, nome: true, situacao: true, sexo: true, estrangeiro: true, regime: true, fotoMime: true } }));
}));

// Ficha individual completa. Os bytes da foto e dos documentos NUNCA vão neste JSON (são servidos em /api/ficheiros).
router.get('/:id', wrap(async (req, res) => {
  const r = await prisma.recluso.findUnique({
    where: { id: idValido(req.params.id) },
    select: {
      id: true, codigo: true, nome: true, dataNascimento: true, situacao: true, sexo: true, estrangeiro: true, regime: true, criadoEm: true, atualizadoEm: true,
      fotoNome: true, fotoMime: true,
      estabelecimento: { select: { nome: true, provincia: true } },
      cela: { select: { codigo: true, bloco: { select: { nome: true } } } },
      processos: { orderBy: { id: 'asc' }, select: { id: true, numero: true, tribunal: true, crime: true, pena: true } },
      documentos: { orderBy: { criadoEm: 'desc' }, select: { id: true, tipo: true, nome: true, mime: true, tamanho: true, criadoEm: true, movimentacaoId: true } },
      movimentacoes: {
        orderBy: { criadoEm: 'desc' },
        select: {
          id: true, tipo: true, estado: true, origemDestino: true, motivoTipo: true, motivo: true, pena: true, criadoEm: true, confirmadoEm: true,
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

// Julgamento: passa a condenado (com pena) ou volta a preventivo.
const txt = (v, n) => (String(v ?? '').trim().slice(0, n) || null);
router.patch('/:id/situacao-juridica', exigir('ADMIN', 'DIRETOR', 'AGENTE'), wrap(async (req, res) => {
  const id = idValido(req.params.id), b = req.body || {};
  if (!['PREVENTIVO', 'CONDENADO'].includes(b.regime)) throw erro(400, 'Situação jurídica inválida');
  const r = await prisma.recluso.findUnique({ where: { id }, select: { id: true, regime: true } });
  if (!r) throw erro(404, 'Recluso não encontrado');
  const pena = txt(b.pena, 300);
  if (b.regime === 'CONDENADO' && !pena) throw erro(400, 'Indique a pena aplicada');
  const processoId = b.processoId ? idValido(b.processoId) : null;
  await prisma.$transaction(async (tx) => {
    await tx.recluso.update({ where: { id }, data: { regime: b.regime } });
    if (b.regime !== 'CONDENADO') return;
    if (processoId) {
      const u = await tx.processo.updateMany({ where: { id: processoId, reclusoId: id }, data: { pena } });
      if (u.count !== 1) throw erro(404, 'Processo não encontrado');
    } else {
      await tx.processo.create({ data: { reclusoId: id, numero: txt(b.numero, 60) || 'S/N', tribunal: txt(b.tribunal, 150), crime: txt(b.crime, 200), pena } });
    }
  });
  await auditoria.registar(req, 'ALTERAR_SITUACAO_JURIDICA', 'Recluso', id, JSON.stringify({ de: r.regime, para: b.regime, pena }));
  res.json({ ok: true });
}));

router.delete('/:id', exigir('ADMIN'), wrap(async (req, res) => {
  const r = await rem.apagarRecluso(idValido(req.params.id), String(req.body?.codigo || ''));
  await auditoria.registar(req, 'APAGAR_RECLUSO', 'Recluso', r.id, JSON.stringify({ codigo: r.codigo, nome: r.nome, situacao: r.situacao }));
  res.json({ ok: true });
}));

module.exports = router;
