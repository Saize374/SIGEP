const { erro } = require('./async');

// Moçambique não tem hora de verão: UTC+02:00. Pode mudar com FUSO_HORARIO=+02:00 no .env.
const FUSO = /^[+-]\d{2}:\d{2}$/.test(process.env.FUSO_HORARIO || '') ? process.env.FUSO_HORARIO : '+02:00';
const DIA_MS = 24 * 60 * 60 * 1000;

// «2026-12-10» -> do início ao fim desse dia no fuso do país.
exports.limitesDoDia = (texto) => {
  const t = String(texto || '');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const teste = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!m || teste.getUTCFullYear() !== +m[1] || teste.getUTCMonth() !== +m[2] - 1 || teste.getUTCDate() !== +m[3]) throw erro(400, 'Data inválida');
  const inicio = new Date(`${t}T00:00:00${FUSO}`);
  return { inicio, fim: new Date(inicio.getTime() + DIA_MS - 1) };
};
