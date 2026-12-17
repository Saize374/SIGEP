const prisma = require('../config/database');
// Total = Total anterior - Saídas + Entradas (só movimentações CONFIRMADAS do mês).
exports.resumo = async (estabelecimentoId) => {
  const est = { estabelecimentoId }, doEst = { recluso: { estabelecimentoId } };
  const inicio = new Date(); inicio.setDate(1); inicio.setHours(0, 0, 0, 0);
  const [presentes, pendentes, grupos, porRegime, porSexo, porNac] = await Promise.all([
    prisma.recluso.count({ where: { situacao: 'PRESENTE', ...est } }),
    prisma.movimentacao.count({ where: { estado: 'PENDENTE', ...doEst } }),
    prisma.movimentacao.groupBy({ by: ['tipo'], where: { estado: 'CONFIRMADA', confirmadoEm: { gte: inicio }, ...doEst }, _count: { _all: true } }),
    // População actual por situação jurídica, sexo e nacionalidade (calculada na hora, sem passos manuais).
    prisma.recluso.groupBy({ by: ['regime'], where: { situacao: 'PRESENTE', ...est }, _count: { _all: true } }),
    prisma.recluso.groupBy({ by: ['sexo'], where: { situacao: 'PRESENTE', ...est }, _count: { _all: true } }),
    prisma.recluso.groupBy({ by: ['estrangeiro'], where: { situacao: 'PRESENTE', ...est }, _count: { _all: true } })
  ]);
  const c = (lista, campo, valor) => lista.find((g) => g[campo] === valor)?._count._all ?? 0;
  const n = (t) => grupos.find((g) => g.tipo === t)?._count._all ?? 0;
  const entradas = n('ENTRADA'), recebidas = n('TRANSFERENCIA_RECEBIDA');
  const solturas = n('SOLTURA'), enviadas = n('TRANSFERENCIA_ENVIADA');
  const totais = {
    preventivos: c(porRegime, 'regime', 'PREVENTIVO'), condenados: c(porRegime, 'regime', 'CONDENADO'),
    nacionais: c(porNac, 'estrangeiro', false), estrangeiros: c(porNac, 'estrangeiro', true),
    masculinos: c(porSexo, 'sexo', 'MASCULINO'), femininos: c(porSexo, 'sexo', 'FEMININO'),
  };
  return { presentes, totais, pendentes, entradas, solturas, transfEnviadas: enviadas, transfRecebidas: recebidas,
    totalInicioMes: presentes - (entradas + recebidas) + (solturas + enviadas) };
};
