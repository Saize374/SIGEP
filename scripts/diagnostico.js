// Diagnóstico rápido: npm run diagnostico
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
let falhas = 0;
const ok = (m) => console.log('  [OK]    ' + m);
const mau = (m) => { falhas++; console.log('  [FALHA] ' + m); };

console.log('\nDiagnóstico SIGEP\n');
const maior = Number(process.versions.node.split('.')[0]);
maior >= 18 ? ok(`Node.js ${process.versions.node}`) : mau(`Node.js ${process.versions.node} é antigo (precisa de 18+)`);

const deps = Object.keys(require('../package.json').dependencies);
const faltam = deps.filter((d) => !fs.existsSync(path.join(raiz, 'node_modules', d)));
faltam.length ? mau('Dependências em falta: ' + faltam.join(', ') + '  -> execute: npm install') : ok('Todas as dependências estão instaladas');

if (!fs.existsSync(path.join(raiz, '.env'))) mau('Falta o ficheiro .env  -> copy .env.example .env');
else {
  ok('.env existe');
  if (!faltam.includes('dotenv')) require('dotenv').config({ path: path.join(raiz, '.env') });
  for (const v of ['DATABASE_URL', 'SESSION_SECRET', 'SEED_PASSWORD']) process.env[v] ? ok(v + ' definido') : mau(v + ' não definido no .env');
  if ((process.env.DATABASE_URL || '').includes(':SENHA@')) mau('DATABASE_URL ainda tem a senha de exemplo (SENHA)');
}

(async () => {
  if (!faltam.length && process.env.DATABASE_URL) {
    try {
      const { PrismaClient } = require('@prisma/client');
      const prisma = new PrismaClient();
      try {
        const n = await prisma.usuario.count();
        ok('Ligação ao PostgreSQL e tabelas OK');
        n > 0 ? ok(`${n} utilizador(es) na base de dados`) : mau('Sem utilizadores  -> execute: npm run seed');
        // Colunas novas: fotografia e documentos guardados no PostgreSQL
        try {
          await prisma.recluso.findFirst({ select: { fotoMime: true } });
          await prisma.documento.findFirst({ select: { tamanho: true } });
          ok('Colunas de fotografia e documentos (bytea) existem');
          // Colunas de motivo, pena e dados do recluso: sexo/nacionalidade/situação jurídica e motivo/pena das movimentações
          await prisma.recluso.findFirst({ select: { sexo: true, estrangeiro: true, regime: true } });
          await prisma.movimentacao.findFirst({ select: { motivoTipo: true, pena: true } });
          ok('Colunas de motivo, pena e dados do recluso (sexo, nacionalidade, situação jurídica, motivo, pena) existem');
        } catch (e2) {
          const c2 = e2.errorCode || e2.code;
          mau(c2 === 'P2022' ? 'Faltam colunas (fotografia, documentos, motivo ou pena)  -> execute: npx prisma db push' : 'Colunas: ' + String(e2.message).split('\n').filter(Boolean).pop());
        }
      } catch (e) {
        const c = e.errorCode || e.code;
        mau(c === 'P2021' ? 'Tabelas inexistentes  -> execute: npx prisma db push' : 'Base de dados: ' + String(e.message).split('\n').filter(Boolean).pop());
      } finally { await prisma.$disconnect(); }
    } catch (e) { mau('Cliente Prisma: ' + e.message.split('\n')[0] + '  -> execute: npx prisma generate'); }
  }
  console.log(falhas ? `\n${falhas} problema(s) encontrado(s).\n` : '\nTudo certo. Pode executar: npm start\n');
  process.exit(falhas ? 1 : 0);
})();
