const path = require('path');
const express = require('express');
const helmet = require('helmet');
const sessao = require('./config/session');
const { autenticado } = require('./middlewares/autenticacao');
const erros = require('./middlewares/tratamento-erros');

const https = process.env.USAR_HTTPS === 'true';
const app = express();

// Só confiar em proxy quando configurado (senão o IP e o rate limit podiam ser falsificados).
const proxy = Number(process.env.TRUST_PROXY || 0);
if (proxy > 0) app.set('trust proxy', proxy);

// Sem HTTPS (rede local), "upgrade-insecure-requests" e HSTS fariam o navegador falhar a carregar CSS/JS.
// Com HTTPS ativo, qualquer pedido em http é redirecionado para https.
if (https) app.use((req, res, next) => (req.secure ? next() : res.redirect(308, `https://${req.headers.host}${req.originalUrl}`)));
app.use(helmet({
  hsts: https,
  contentSecurityPolicy: { useDefaults: true, directives: { 'img-src': ["'self'", 'data:', 'blob:'], 'upgrade-insecure-requests': https ? [] : null } }
}));
app.use((req, res, next) => { res.set('Permissions-Policy', 'camera=(self)'); next(); });
app.use(express.json({ limit: '100kb' }));
app.use(sessao);
app.use(express.static(path.join(__dirname, '../frontend')));

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api', autenticado);
app.use('/api/ficheiros', require('./routes/ficheiros.routes'));
app.use('/api/usuarios', require('./routes/usuarios.routes'));
app.use('/api/reclusos', require('./routes/reclusos.routes'));
app.use('/api/movimentacoes', require('./routes/movimentacoes.routes'));
app.use('/api', require('./routes/relatorios.routes'));
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));
app.use(erros);
module.exports = app;
