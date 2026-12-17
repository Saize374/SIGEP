module.exports = (err, req, res, next) => {
  if (err.name === 'MulterError') return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ erro: err.code === 'LIMIT_FILE_SIZE' ? 'Ficheiro demasiado grande (máx. 5 MB)' : 'Upload inválido' });
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ erro: err.status ? err.message : 'Erro interno' });
};
