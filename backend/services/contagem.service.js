const prisma = require('../config/database');
// Total = Total anterior - Saídas + Entradas (só movimentações CONFIRMADAS do mês).
exports.resumo = async () => {
  const inicio = new Date(); inicio.setDate(1); inicio.setHours(0, 0, 0, 0);
  const [presentes, pendentes, grupos] = await Promise.all([
    prisma.recluso.count({ where: { situacao: 'PRESENTE' } }),
    prisma.movimentacao.count({ where: { estado: 'PENDENTE' } }),
    prisma.movimentacao.groupBy({ by: ['tipo'], where: { estado: 'CONFIRMADA', confirmadoEm: { gte: inicio } }, _count: { _all: true } })
  ]);
  const n = (t) => grupos.find((g) => g.tipo === t)?._count._all ?? 0;
  const entradas = n('ENTRADA'), recebidas = n('TRANSFERENCIA_RECEBIDA');
  const solturas = n('SOLTURA'), enviadas = n('TRANSFERENCIA_ENVIADA');
  return { presentes, pendentes, entradas, solturas, transfEnviadas: enviadas, transfRecebidas: recebidas,
    totalInicioMes: presentes - (entradas + recebidas) + (solturas + enviadas) };
};
