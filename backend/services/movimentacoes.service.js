const crypto = require('crypto');
const prisma = require('../config/database');
const { erro } = require('../utils/async');
const { codigoFinal } = require('../utils/gerar-codigo');
const ENTRADAS = ['ENTRADA', 'TRANSFERENCIA_RECEBIDA'];
const SAIDAS = ['SOLTURA', 'TRANSFERENCIA_ENVIADA'];
const NOVA_SITUACAO = { ENTRADA: 'PRESENTE', TRANSFERENCIA_RECEBIDA: 'PRESENTE', SOLTURA: 'SOLTO', TRANSFERENCIA_ENVIADA: 'TRANSFERIDO' };
const TIPO_DOC = { ENTRADA: 'CONDUCAO', TRANSFERENCIA_RECEBIDA: 'GUIA_TRANSFERENCIA', SOLTURA: 'SOLTURA', TRANSFERENCIA_ENVIADA: 'GUIA_TRANSFERENCIA' };

// A base de dados pode estar longe (ex.: Neon nos EUA), por isso cada ida à base custa tempo.
// Por isso: validações e leituras ficam FORA da transação, e dentro só ficam poucas escritas
// (o documento vai aninhado na própria criação da movimentação). O limite é também mais largo.
const OPCOES_TX = { maxWait: 15000, timeout: 60000 };

exports.registar = async ({ tipo, reclusoId, recluso, origemDestino, motivo, foto, doc }, user) => {
  if (![...ENTRADAS, ...SAIDAS].includes(tipo)) throw erro(400, 'Tipo inválido');
  if (ENTRADAS.includes(tipo) && !foto) throw erro(400, 'A fotografia tirada na câmara é obrigatória');
  if (tipo === 'ENTRADA' && !doc) throw erro(400, 'Carregue o mandado de condução');
  if (tipo === 'SOLTURA' && !doc) throw erro(400, 'Carregue a foto ou o documento da soltura');

  const entrada = ENTRADAS.includes(tipo);
  const agora = new Date();
  const docDados = (rid) => doc ? { create: { reclusoId: rid, tipo: TIPO_DOC[tipo], nome: doc.nome, mime: doc.mime, tamanho: doc.tamanho, dados: doc.buffer } } : undefined;

  // ---------- Validações (fora da transação) ----------
  let dadosRecluso = null, processo = null, rid = null;
  if (entrada) {
    if (!recluso?.nome?.trim()) throw erro(400, 'Nome do recluso obrigatório');
    const nasc = recluso.dataNascimento ? new Date(recluso.dataNascimento) : null;
    if (nasc && Number.isNaN(nasc.getTime())) throw erro(400, 'Data de nascimento inválida');
    const txt = (v, n) => (String(v ?? '').trim().slice(0, n) || null);
    dadosRecluso = {
      codigo: `TMP-${crypto.randomUUID()}`, nome: recluso.nome.trim().slice(0, 150), dataNascimento: nasc,
      fotoNome: foto.nome, fotoMime: foto.mime, fotoDados: foto.buffer, // fotografia no PostgreSQL
      estabelecimentoId: user.estabelecimentoId, situacao: 'PRESENTE',
    };
    const numero = txt(recluso.numeroProcesso, 60), crime = txt(recluso.crime, 200), tribunal = txt(recluso.tribunal, 150);
    if (numero || crime || tribunal) processo = { numero: numero || 'S/N', crime, tribunal };
  } else {
    rid = Number(reclusoId);
    if (!Number.isInteger(rid) || rid <= 0) throw erro(400, 'Selecione o recluso');
    const r = await prisma.recluso.findUnique({ where: { id: rid }, select: { situacao: true } });
    if (!r) throw erro(404, 'Recluso não encontrado');
    if (r.situacao !== 'PRESENTE') throw erro(400, 'O recluso não está presente');
  }

  // ---------- Escritas (dentro da transação, o mínimo possível) ----------
  return prisma.$transaction(async (tx) => {
    let id;
    if (entrada) {
      const r = await tx.recluso.create({ data: { ...dadosRecluso, ...(processo ? { processos: { create: processo } } : {}) }, select: { id: true } });
      await tx.recluso.update({ where: { id: r.id }, data: { codigo: codigoFinal(r.id) } });
      id = r.id;
    } else {
      // Mudança condicional: impede duas saídas em simultâneo para o mesmo recluso.
      const u = await tx.recluso.updateMany({ where: { id: rid, situacao: 'PRESENTE' }, data: { situacao: NOVA_SITUACAO[tipo] } });
      if (u.count !== 1) throw erro(400, 'O recluso não está presente');
      id = rid;
    }
    return tx.movimentacao.create({
      data: { tipo, reclusoId: id, origemDestino: origemDestino || null, motivo: motivo || null,
        registadoPorId: user.id, estado: 'CONFIRMADA', confirmadoEm: agora, documentos: docDados(id) },
      select: { id: true, tipo: true, reclusoId: true, estado: true },
    });
  }, OPCOES_TX);
};
