// Motivos de entrada e saída (a ordem é a do formulário em papel).
// A ordem é a do formulário em papel. É a ÚNICA fonte: o frontend lê-a em GET /api/motivos.
const ENTRADA = [
  ['PRIMARIO', 'Primários'],
  ['REINCIDENTE', 'Reincidentes'],
  ['CONDENACAO_DETENCAO', 'Condenação ou detenção'],
  ['REVOGACAO_LC', 'Revogação da LC'],
  ['TRANSFERENCIA_ENTRADA', 'Transferência'],
  ['RECAPTURA', 'Recapturas'],
  ['SEM_INFO_ENTRADA', 'Sem informação do motivo'],
  ['OUTROS_ENTRADA', 'Outros motivos'],
];
const SAIDA = [
  ['CUMPRIMENTO_PENA', 'Cumprimento de pena'],
  ['ABSOLVICAO', 'Absolvições'],
  ['TIR', 'TIR'],
  ['PAGAMENTO_MULTA', 'Pagamento de multa'],
  ['CAUCAO', 'Caução'],
  ['LIBERDADE_CONDICIONAL', 'Liberdade condicional'],
  ['AMNISTIA', 'Amnistia'],
  ['INDULTO', 'Indulto'],
  ['PERDAO', 'Perdão'],
  ['PAGAMENTO_CUSTAS', 'Pagamento de custas'],
  ['ABSTENCAO', 'Abstenção'],
  ['CONVERSAO', 'Conversão'],
  ['PAPP', 'PAPP'],
  ['TRANSFERENCIA_SAIDA', 'Transferência'],
  ['EVASAO', 'Evasões'],
  ['OBITO', 'Óbitos'],
  ['SEM_INFO_SAIDA', 'Sem informação do motivo'],
  ['OUTROS_SAIDA', 'Outros motivos'],
];

const lista = (a) => a.map(([codigo, rotulo]) => ({ codigo, rotulo }));
const codigos = (a) => a.map(([c]) => c);

// Cada tipo de movimentação aceita estes motivos. As transferências têm motivo fixo.
const PERMITIDOS = {
  ENTRADA: codigos(ENTRADA).filter((c) => c !== 'TRANSFERENCIA_ENTRADA'),
  TRANSFERENCIA_RECEBIDA: ['TRANSFERENCIA_ENTRADA'],
  SOLTURA: codigos(SAIDA).filter((c) => c !== 'TRANSFERENCIA_SAIDA'),
  TRANSFERENCIA_ENVIADA: ['TRANSFERENCIA_SAIDA'],
};

// Registos antigos (sem motivo escolhido) contam como «Sem informação do motivo».
const PADRAO = { ENTRADA: 'SEM_INFO_ENTRADA', TRANSFERENCIA_RECEBIDA: 'TRANSFERENCIA_ENTRADA', SOLTURA: 'SEM_INFO_SAIDA', TRANSFERENCIA_ENVIADA: 'TRANSFERENCIA_SAIDA' };
const efetivo = (m) => m.motivoTipo || PADRAO[m.tipo];

// Saídas em que a situação do recluso não é «Solto».
const SITUACAO_POR_MOTIVO = { EVASAO: 'EVADIDO', OBITO: 'FALECIDO' };

module.exports = { ENTRADA, SAIDA, PERMITIDOS, PADRAO, efetivo, SITUACAO_POR_MOTIVO, lista, codigos };
