// Ponto de entrada do SIGEP (pasta principal).  Uso: npm start   ou   node server.js
const fs = require('fs');
const path = require('path');

function falhar(msg) {
  console.error(`\n[SIGEP] ERRO: ${msg}\n`);
  process.exit(1);
}

// 1) Dependências instaladas?
let dotenv;
try { dotenv = require('dotenv'); }
catch { falhar('As dependências não estão instaladas.\n        Execute "npm install" nesta pasta (é preciso internet).\n        Se der ETIMEDOUT, veja a secção "Problemas de rede" no README.md.'); }

// 2) Ficheiro .env
const envFile = path.join(__dirname, '.env');
// Em alojamento na nuvem (ex.: Render) as variáveis vêm do painel, sem ficheiro .env.
if (fs.existsSync(envFile)) {
  const lido = dotenv.config({ path: envFile });
  if (lido.error) falhar('Não foi possível ler o .env: ' + lido.error.message);
} else if (!process.env.DATABASE_URL) {
  falhar('Falta o ficheiro .env.\n        Execute:  copy .env.example .env   e preencha os valores.');
}

const { DATABASE_URL, SESSION_SECRET } = process.env;
if (!DATABASE_URL || DATABASE_URL.includes(':SENHA@')) falhar('DATABASE_URL não está preenchida no .env (troque "SENHA" pela senha real do PostgreSQL).');
if (!SESSION_SECRET || SESSION_SECRET.length < 16) falhar('SESSION_SECRET no .env tem de ter pelo menos 16 caracteres.');
if (SESSION_SECRET === 'troque-por-um-texto-longo-e-aleatorio') {
  if (process.env.NODE_ENV === 'production') falhar('Troque o SESSION_SECRET do .env por um texto aleatório próprio.');
  console.warn('[SIGEP] Aviso: use um SESSION_SECRET próprio no .env.');
}
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) falhar('PORT inválida no .env.');

// 3) Carregar a aplicação
let app, prisma;
try {
  prisma = require('./backend/config/database');
  app = require('./backend/app');
} catch (e) {
  if (e.code === 'MODULE_NOT_FOUND') falhar(`Módulo em falta: ${String(e.message).split('\n')[0]}\n        Execute "npm install".`);
  if (/did not initialize|prisma generate/i.test(String(e.message))) falhar('O cliente Prisma não foi gerado.\n        Execute: npx prisma generate');
  throw e;
}

// Em alojamento na nuvem (Render) a aplicação está atrás de um proxy.
// Sem isto, o express-rate-limit e os cookies de sessão seguros não funcionam bem.
if (process.env.NODE_ENV === 'production' || process.env.RENDER) {
  app.set('trust proxy', 1);
}

// 4) Base de dados pronta?
async function verificarBD() {
  try {
    await prisma.usuario.count();
    // Confirma também que o modelo da listagem bate com a BD (apanha cedo o erro de schema desactualizado).
    await prisma.recluso.count();
  } catch (e) {
    const c = e.errorCode || e.code;
    if (c === 'P2021' || c === 'P2022') falhar('As tabelas ou colunas ainda não existem na base de dados.\n        Execute: npx prisma db push   e depois: npm run seed');
    if (['P1000', 'P1001', 'P1002', 'P1003'].includes(c)) falhar('Não foi possível ligar ao PostgreSQL.\n        Verifique se o serviço está ativo e se DATABASE_URL (utilizador, senha, base "sigep") está certa.');
    throw e;
  }
}

verificarBD().then(() => {
  const server = app.listen(port, () => console.log(`SIGEP a correr na porta ${port}`));
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') falhar(`A porta ${port} já está a ser usada. Feche o outro programa ou mude PORT no .env.`);
    throw e;
  });
  const sair = () => server.close(async () => { await prisma.$disconnect().catch(() => {}); process.exit(0); });
  process.on('SIGINT', sair);
  process.on('SIGTERM', sair);
}).catch((e) => { console.error(e); process.exit(1); });

process.on('unhandledRejection', (e) => console.error('[SIGEP] Promessa rejeitada:', e));
