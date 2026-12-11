const rateLimit = require('express-rate-limit');
exports.loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true,
  standardHeaders: true, legacyHeaders: false,
  message: { erro: 'Demasiadas tentativas. Tente mais tarde.' }
});
