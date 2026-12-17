exports.wrap = (fn) => (req, res, next) => Promise.resolve().then(() => fn(req, res, next)).catch(next);
exports.erro = (status, message) => Object.assign(new Error(message), { status });
// Valida um id vindo da URL (evita erros 500 do Prisma com "abc", 0 ou números enormes).
exports.idValido = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0 || n > 2147483647) throw exports.erro(400, 'ID inválido');
  return n;
};
