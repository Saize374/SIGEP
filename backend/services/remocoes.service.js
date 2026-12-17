const prisma = require('../config/database');
const { erro } = require('../utils/async');

// Apaga o recluso e tudo o que lhe pertence (fotografia e documentos estão nas próprias linhas do PostgreSQL).
exports.apagarRecluso = async (id, codigo) => {
  const r = await prisma.recluso.findUnique({ where: { id }, select: { id: true, codigo: true, nome: true, situacao: true } });
  if (!r) throw erro(404, 'Recluso não encontrado');
  if (codigo !== r.codigo) throw erro(400, 'Código de confirmação incorreto');
  await prisma.$transaction([
    prisma.documento.deleteMany({ where: { reclusoId: id } }),
    prisma.processo.deleteMany({ where: { reclusoId: id } }),
    prisma.movimentacao.deleteMany({ where: { reclusoId: id } }),
    prisma.recluso.delete({ where: { id } })
  ]);
  return r;
};

async function garantirOutroAdmin(id) {
  const outros = await prisma.usuario.count({ where: { perfil: 'ADMIN', ativo: true, id: { not: id } } });
  if (!outros) throw erro(400, 'Tem de existir pelo menos um administrador ativo');
}
exports.terminarSessoes = (id) =>
  prisma.$executeRaw`DELETE FROM sessoes WHERE (sess->'user'->>'id')::int = ${id}`.catch(() => {});

exports.alterarAtivo = async (id, ativo, atual) => {
  if (id === atual.id) throw erro(400, 'Não pode desativar a sua própria conta');
  const u = await prisma.usuario.findUnique({ where: { id } });
  if (!u) throw erro(404, 'Utilizador não encontrado');
  if (!ativo && u.perfil === 'ADMIN') await garantirOutroAdmin(id);
  await prisma.usuario.update({ where: { id }, data: { ativo } });
  if (!ativo) await exports.terminarSessoes(id);
  return u;
};
exports.apagarUsuario = async (id, atual) => {
  if (id === atual.id) throw erro(400, 'Não pode apagar a sua própria conta');
  const u = await prisma.usuario.findUnique({ where: { id } });
  if (!u) throw erro(404, 'Utilizador não encontrado');
  if (u.perfil === 'ADMIN' && u.ativo) await garantirOutroAdmin(id);
  const hist = await prisma.movimentacao.count({ where: { OR: [{ registadoPorId: id }, { aprovadoPorId: id }] } });
  if (hist) throw erro(409, `Tem ${hist} movimentação(ões) no histórico e não pode ser apagado sem perder a rastreabilidade. Desative-o.`);
  await prisma.usuario.delete({ where: { id } }); // a auditoria fica, com usuarioId nulo
  await exports.terminarSessoes(id);
  return u;
};
