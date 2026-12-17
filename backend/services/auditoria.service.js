const prisma = require('../config/database');
exports.registar = (req, acao, entidade, entidadeId, detalhe) =>
  prisma.auditoria.create({ data: { usuarioId: req.session.user?.id ?? null, acao, entidade, entidadeId: entidadeId ?? null, detalhe: detalhe ?? null, ip: req.ip } });
