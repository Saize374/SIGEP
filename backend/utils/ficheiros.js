const { erro } = require('./async');

// Ficheiros guardados no PostgreSQL (colunas bytea). Nada é escrito em disco.
// O tipo é detetado pelo conteúdo (magic bytes), não pelo nome nem pelo tipo declarado.
function detetar(b) {
  if (!Buffer.isBuffer(b) || b.length < 5) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return { ext: 'png', mime: 'image/png' };
  if (b.subarray(0, 4).equals(Buffer.from('%PDF'))) return { ext: 'pdf', mime: 'application/pdf' };
  return null;
}

function preparar(file, permitidos) {
  const t = detetar(file.buffer);
  if (!t || !permitidos.includes(t.ext)) throw erro(400, 'Ficheiro inválido. Permitido: ' + permitidos.join(', ').toUpperCase());
  return {
    buffer: file.buffer,
    mime: t.mime,
    tamanho: file.size,
    nome: String(file.originalname || `ficheiro.${t.ext}`).replace(/[\r\n"\\]/g, '').slice(0, 100),
  };
}

exports.validarFoto = (file) => preparar(file, ['jpg', 'png']);
exports.validarDocumento = (file) => preparar(file, ['jpg', 'png', 'pdf']);
