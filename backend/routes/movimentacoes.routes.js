const router = require('express').Router();
const multer = require('multer');
const prisma = require('../config/database');
const { wrap } = require('../utils/async');
const { exigir } = require('../middlewares/permissoes');
const svc = require('../services/movimentacoes.service');
const auditoria = require('../services/auditoria.service');
const ficheiros = require('../utils/ficheiros');
const { limitesDoDia } = require('../utils/datas');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 5 } })
  .fields([{ name: 'foto', maxCount: 1 }, { name: 'fotoEsquerda', maxCount: 1 }, { name: 'fotoDireita', maxCount: 1 },
    { name: 'fotoMarcas', maxCount: 1 }, { name: 'documento', maxCount: 1 }]);

router.get('/', wrap(async (req, res) => {
  const estado = String(req.query.estado || '');
  const meu = { recluso: { estabelecimentoId: req.session.user.estabelecimentoId } };
  const where = ['PENDENTE', 'CONFIRMADA', 'REJEITADA'].includes(estado) ? { estado, ...meu } : { ...meu };
  if (req.query.data) { const { inicio, fim } = limitesDoDia(String(req.query.data)); where.criadoEm = { gte: inicio, lte: fim }; }
  res.json(await prisma.movimentacao.findMany({ where, orderBy: { criadoEm: 'desc' }, take: 200,
    include: { recluso: { select: { id: true, codigo: true, nome: true, fotoMime: true } }, registadoPor: { select: { nome: true } }, documentos: { select: { id: true, tipo: true } } } }));
}));
router.post('/', exigir('ADMIN', 'DIRETOR', 'AGENTE'), upload, wrap(async (req, res) => {
  const b = req.body || {}, f = req.files || {};
  // Validação pelo conteúdo; os bytes seguem para o serviço, que os grava no PostgreSQL.
  const foto = f.foto?.[0] ? ficheiros.validarFoto(f.foto[0]) : null;
  const doc = f.documento?.[0] ? ficheiros.validarDocumento(f.documento[0]) : null;
  const fotoEsq = f.fotoEsquerda?.[0] ? ficheiros.validarFoto(f.fotoEsquerda[0]) : null;
  const fotoDir = f.fotoDireita?.[0] ? ficheiros.validarFoto(f.fotoDireita[0]) : null;
  const fotoMarcas = f.fotoMarcas?.[0] ? ficheiros.validarFoto(f.fotoMarcas[0]) : null;
  const m = await svc.registar({ tipo: b.tipo, reclusoId: b.reclusoId,
    recluso: b, // o serviço escolhe e valida os campos da ficha de cadastro
    motivoTipo: b.motivoTipo, origemDestino: b.origemDestino, motivo: b.motivo, pena: b.pena, foto, fotoEsq, fotoDir, fotoMarcas, doc }, req.session.user);
  await auditoria.registar(req, 'REGISTAR_' + m.tipo, 'Movimentacao', m.id, m.motivoTipo);
  res.status(201).json(m);
}));
module.exports = router;
