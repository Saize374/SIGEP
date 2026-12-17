// Cópia de segurança da base de dados (inclui fotografias e documentos, que estão no PostgreSQL).
// Uso: npm run backup        (agende no Agendador de Tarefas do Windows ou no cron, todas as noites)
// Opcional no .env:  BACKUP_SENHA=<texto longo>  -> cifra a cópia (AES-256-GCM).  BACKUP_PASTA, BACKUP_MANTER (n.º de cópias a guardar, por defeito 30)
require('dotenv').config();
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const url = process.env.DATABASE_URL;
if (!url) { console.error('[backup] DATABASE_URL em falta no .env'); process.exit(1); }
const pasta = path.resolve(process.env.BACKUP_PASTA || path.join(__dirname, '..', 'backups'));
const manter = Math.max(1, Number(process.env.BACKUP_MANTER || 30));
const senha = process.env.BACKUP_SENHA || '';
if (senha && senha.length < 20) { console.error('[backup] BACKUP_SENHA deve ter pelo menos 20 caracteres.'); process.exit(1); }
fs.mkdirSync(pasta, { recursive: true });
const carimbo = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const destino = path.join(pasta, `sigep_${carimbo}.backup${senha ? '.enc' : ''}`);

const dump = spawn('pg_dump', ['--format=custom', '--no-owner', '--dbname', url], { stdio: ['ignore', 'pipe', 'inherit'] });
dump.on('error', (e) => { console.error('[backup] Não foi possível executar o pg_dump (instale o cliente PostgreSQL e ponha-o no PATH):', e.message); process.exit(1); });
const out = fs.createWriteStream(destino, { mode: 0o600 });
let fluxo = dump.stdout;
if (senha) {
  // Ficheiro: "SIGEPBK1" | salt(16) | iv(12) | dados cifrados | tag(16)
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const chave = crypto.scryptSync(senha, salt, 32);
  const cifra = crypto.createCipheriv('aes-256-gcm', chave, iv);
  out.write(Buffer.concat([Buffer.from('SIGEPBK1'), salt, iv]));
  fluxo = dump.stdout.pipe(cifra);
  cifra.on('end', () => out.end(cifra.getAuthTag()));
  cifra.pipe(out, { end: false });
} else fluxo.pipe(out);
let saiu = null, fechou = false;
const verificar = () => { if (saiu === null || !fechou) return; if (saiu === 0) depois(); else falhou(); };
out.on('close', () => { fechou = true; verificar(); });
dump.on('exit', (c) => { saiu = c ?? 1; verificar(); });
function falhou() { try { fs.unlinkSync(destino); } catch {} console.error('[backup] FALHOU: o pg_dump terminou com erro. Nenhuma cópia foi guardada.'); process.exit(1); }
function depois() {
  const tam = fs.statSync(destino).size;
  if (tam < 100) { falhou(); return; }
  console.log(`[backup] OK: ${destino} (${(tam / 1048576).toFixed(1)} MB)${senha ? ' [cifrada]' : ' [SEM cifra: defina BACKUP_SENHA]'}`);
  const antigas = fs.readdirSync(pasta).filter((n) => /^sigep_.*\.backup(\.enc)?$/.test(n)).sort().reverse().slice(manter);
  antigas.forEach((n) => { fs.unlinkSync(path.join(pasta, n)); console.log('[backup] removida cópia antiga:', n); });
}
