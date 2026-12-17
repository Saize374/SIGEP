const crypto = require('crypto');
const prisma = require('../config/database');
const { erro } = require('../utils/async');
const { codigoFinal } = require('../utils/gerar-codigo');
const { PERMITIDOS, SITUACAO_POR_MOTIVO } = require('../utils/motivos');
const ENTRADAS = ['ENTRADA', 'TRANSFERENCIA_RECEBIDA'];
const SAIDAS = ['SOLTURA', 'TRANSFERENCIA_ENVIADA'];
const NOVA_SITUACAO = { ENTRADA: 'PRESENTE', TRANSFERENCIA_RECEBIDA: 'PRESENTE', SOLTURA: 'SOLTO', TRANSFERENCIA_ENVIADA: 'TRANSFERIDO' };
const TIPO_DOC = { ENTRADA: 'CONDUCAO', TRANSFERENCIA_RECEBIDA: 'GUIA_TRANSFERENCIA', SOLTURA: 'SOLTURA', TRANSFERENCIA_ENVIADA: 'GUIA_TRANSFERENCIA' };

// A base de dados pode estar longe (ex.: Neon nos EUA), por isso cada ida à base custa tempo.
// Por isso: validações e leituras ficam FORA da transação, e dentro só ficam poucas escritas
// (o documento vai aninhado na própria criação da movimentação). O limite é também mais largo.
const OPCOES_TX = { maxWait: 15000, timeout: 60000 };

const txt = (v, n) => (String(v ?? '').trim().slice(0, n) || null);

exports.registar = async ({ tipo, reclusoId, recluso, motivoTipo, origemDestino, motivo, pena, foto, fotoEsq, fotoDir, fotoMarcas, doc }, user) => {
  if (![...ENTRADAS, ...SAIDAS].includes(tipo)) throw erro(400, 'Tipo inválido');

  // Motivo da entrada/saída. As transferências têm motivo fixo.
  const permitidos = PERMITIDOS[tipo];
  const motivoFinal = permitidos.length === 1 ? permitidos[0] : String(motivoTipo || '');
  if (!motivoFinal) throw erro(400, 'Escolha o motivo da ' + (ENTRADAS.includes(tipo) ? 'entrada' : 'saída'));
  if (!permitidos.includes(motivoFinal)) throw erro(400, 'Esse motivo não é válido para este tipo de registo');

  // Evasão e óbito: não há documento de soltura.
  const semDocumento = !!SITUACAO_POR_MOTIVO[motivoFinal];
  if (ENTRADAS.includes(tipo) && !foto) throw erro(400, 'A fotografia frontal é obrigatória');
  if (ENTRADAS.includes(tipo) && !fotoEsq) throw erro(400, 'A fotografia do lado esquerdo é obrigatória');
  if (ENTRADAS.includes(tipo) && !fotoDir) throw erro(400, 'A fotografia do lado direito é obrigatória');
  if (tipo === 'ENTRADA' && !doc) throw erro(400, 'Carregue o mandado de condução');
  if (tipo === 'SOLTURA' && !doc && !semDocumento) throw erro(400, 'Carregue a foto ou o documento da soltura');

  const entrada = ENTRADAS.includes(tipo);
  const agora = new Date();
  const docDados = (rid) => doc ? { create: { reclusoId: rid, tipo: TIPO_DOC[tipo], nome: doc.nome, mime: doc.mime, tamanho: doc.tamanho, dados: doc.buffer } } : undefined;

  // ---------- Validações (fora da transação) ----------
  let dadosRecluso = null, processo = null, rid = null, penaFinal = txt(pena, 300);
  if (entrada) {
    const r = recluso || {};
    const T = (k, n = 150) => txt(r[k], n);
    // Campos essenciais (obrigatórios no registo de entrada). Os restantes são opcionais.
    const falta = [];
    const obrig = (k, rotulo) => { if (!T(k)) falta.push(rotulo); };
    obrig('nome', 'Nome completo'); obrig('naturalidade', 'Naturalidade'); obrig('nacionalidade', 'Nacionalidade');
    obrig('provincia', 'Província'); obrig('distrito', 'Distrito/Cidade'); obrig('bairro', 'Bairro');
    obrig('numeroRegisto', 'N.º de registo'); obrig('autoridadeInternar', 'Autoridade que manda internar');
    obrig('localDetencao', 'Local de detenção'); obrig('numeroProcesso', 'N.º de processo');
    obrig('crime', 'Crime'); obrig('tribunal', 'Tribunal');
    if (!T('pai') && !T('mae')) falta.push('Filiação (pai ou mãe)');
    if (falta.length) throw erro(400, 'Preencha os campos obrigatórios: ' + falta.join(', ') + '.');

    const data = (k, rotulo, obrigatoria) => {
      const v = T(k, 20);
      if (!v) { if (obrigatoria) throw erro(400, `${rotulo} obrigatória`); return null; }
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) throw erro(400, `${rotulo} inválida`);
      if (d.getTime() > Date.now() + 24 * 3600 * 1000) throw erro(400, `${rotulo} não pode estar no futuro`);
      return d;
    };
    const nasc = data('dataNascimento', 'Data de nascimento', true);
    const detencao = data('dataDetencao', 'Data de detenção', true);
    if (!['MASCULINO', 'FEMININO'].includes(r.sexo)) throw erro(400, 'Indique o sexo do recluso');
    const regime = r.regime === 'CONDENADO' ? 'CONDENADO' : 'PREVENTIVO';
    const nacionalidade = T('nacionalidade', 80);
    // Nacional/estrangeiro é calculado a partir da nacionalidade, para os totais da página inicial não ficarem incoerentes.
    const estrangeiro = !/^mocambican/.test(nacionalidade.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
    const dep = T('dependentes', 3);
    if (dep && !/^\d{1,2}$/.test(dep)) throw erro(400, 'N.º de dependentes inválido');
    dadosRecluso = {
      codigo: `TMP-${crypto.randomUUID()}`, nome: T('nome'), dataNascimento: nasc,
      sexo: r.sexo, estrangeiro, regime, nacionalidade,
      alcunha: T('alcunha'), bi: T('bi', 40), nuit: T('nuit', 40), outroDoc: T('outroDoc', 80), pai: T('pai'), mae: T('mae'),
      naturalidade: T('naturalidade', 80), estadoCivil: T('estadoCivil', 40), corPele: T('corPele', 40), dependentes: dep ? Number(dep) : null,
      provincia: T('provincia', 80), distrito: T('distrito', 80), bairro: T('bairro', 80), rua: T('rua', 100), quarteirao: T('quarteirao', 40),
      celula: T('celula', 40), casaNumero: T('casaNumero', 20), telefones: T('telefones', 80), refFamiliar: T('refFamiliar'), refContacto: T('refContacto', 60),
      numeroRegisto: T('numeroRegisto', 60), autoridadeInternar: T('autoridadeInternar'), pessoaAcompanhou: T('pessoaAcompanhou'),
      dataDetencao: detencao, localDetencao: T('localDetencao'), circunstancias: T('circunstancias', 500), juizInternamento: T('juizInternamento'),
      marcasDescricao: T('marcasDescricao', 500),
      fotoNome: foto.nome, fotoMime: foto.mime, fotoDados: foto.buffer, // fotografia frontal no PostgreSQL
      estabelecimentoId: user.estabelecimentoId, situacao: 'PRESENTE',
      fotos: { create: [
        { tipo: 'LATERAL_ESQUERDA', nome: fotoEsq.nome, mime: fotoEsq.mime, dados: fotoEsq.buffer },
        { tipo: 'LATERAL_DIREITA', nome: fotoDir.nome, mime: fotoDir.mime, dados: fotoDir.buffer },
        ...(fotoMarcas ? [{ tipo: 'CICATRIZ_TATUAGEM', nome: fotoMarcas.nome, mime: fotoMarcas.mime, dados: fotoMarcas.buffer }] : []),
      ] },
    };
    // Condenado: julgamento e pena são essenciais.
    let julg = {};
    if (regime === 'CONDENADO') {
      const f2 = [];
      if (!T('penaPrisao', 300) && !txt(pena, 300)) f2.push('Pena de prisão');
      if (!T('dataJulgamento')) f2.push('Data de julgamento');
      if (!T('autoridadeJulgou')) f2.push('Autoridade que julgou');
      if (f2.length) throw erro(400, 'Para um condenado, preencha: ' + f2.join(', ') + '.');
      julg = { dataJulgamento: data('dataJulgamento', 'Data de julgamento', true), sentenca: T('sentenca', 300), penaMulta: T('penaMulta', 200),
        dps: T('dps', 60), dpsn: T('dpsn', 60), autoridadeJulgou: T('autoridadeJulgou'), juizJulgamento: T('juizJulgamento') };
    }
    penaFinal = regime === 'CONDENADO' ? (T('penaPrisao', 300) || txt(pena, 300)) : null;
    processo = { numero: T('numeroProcesso', 120), crime: T('crime', 200), tribunal: T('tribunal'), pena: penaFinal, formaProcesso: T('formaProcesso', 100), ...julg };
  } else {
    rid = Number(reclusoId);
    if (!Number.isInteger(rid) || rid <= 0) throw erro(400, 'Selecione o recluso');
    const r = await prisma.recluso.findFirst({ where: { id: rid, estabelecimentoId: user.estabelecimentoId }, select: { situacao: true } });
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
      const u = await tx.recluso.updateMany({ where: { id: rid, situacao: 'PRESENTE', estabelecimentoId: user.estabelecimentoId }, data: { situacao: SITUACAO_POR_MOTIVO[motivoFinal] || NOVA_SITUACAO[tipo] } });
      if (u.count !== 1) throw erro(400, 'O recluso não está presente');
      id = rid;
    }
    return tx.movimentacao.create({
      data: { tipo, reclusoId: id, origemDestino: txt(origemDestino, 150), motivoTipo: motivoFinal, motivo: txt(motivo, 300), pena: penaFinal,
        registadoPorId: user.id, estado: 'CONFIRMADA', confirmadoEm: agora, documentos: docDados(id) },
      select: { id: true, tipo: true, reclusoId: true, estado: true, motivoTipo: true },
    });
  }, OPCOES_TX);
};
