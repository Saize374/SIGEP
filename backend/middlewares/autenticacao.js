exports.autenticado = (req, res, next) =>
  req.session.user ? next() : res.status(401).json({ erro: 'Não autenticado' });
