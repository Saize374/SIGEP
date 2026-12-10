require('dotenv').config();
const { Client } = require('pg');
const c = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 30000 });
c.connect()
  .then(() => c.query('select now()'))
  .then(r => { console.log('LIGACAO OK', r.rows[0]); return c.end(); })
  .catch(e => { console.log('ERRO:', e.code, e.message); process.exit(1); });
