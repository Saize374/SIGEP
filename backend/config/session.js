const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.on('error', (e) => console.error('[SIGEP] Erro no pool PostgreSQL:', e.message));
// A tabela "sessoes" é criada pelo Prisma (modelo Sessao), por isso createTableIfMissing fica desligado.
module.exports = session({
  store: new PgStore({ pool, tableName: 'sessoes', createTableIfMissing: false }),
  secret: process.env.SESSION_SECRET, name: 'sigep.sid',
  resave: false, saveUninitialized: false, rolling: true,
  cookie: { httpOnly: true, sameSite: 'strict', secure: process.env.USAR_HTTPS === 'true', maxAge: 30 * 60 * 1000 }
});
