exports.exigir = (...perfis) => (req, res, next) =>
  perfis.includes(req.session.user.perfil) ? next() : res.status(403).json({ erro: 'Sem permissão' });
