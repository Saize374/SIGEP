// Restaura uma cópia feita por "npm run backup".
// Uso: node scripts/restaurar.js backups/sigep_2026-12-17-02-00.backup.enc [base_de_destino_url]
// ATENÇÃO: por defeito restaura para a DATABASE_URL do .env e SUBSTITUI os dados atuais. Teste primeiro numa base à parte.
require('dotenv').config();
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const [ficheiro, alvo] = process.argv.slice(2);
if (!ficheiro || !fs.existsSync(ficheiro)) { console.error('Uso: node scripts/restaurar.js <ficheiro .backup ou .backup.enc> [url_da_base]'); process.exit(1); }
const url = alvo || process.env.DATABASE_URL;
let dados = fs.readFileSync(ficheiro);
if (dados.subarray(0, 8).toString() === 'SIGEPBK1') {
  const senha = process.env.BACKUP_SENHA;
  if (!senha) { console.error('Cópia cifrada: defina BACKUP_SENHA no .env.'); process.exit(1); }
  try {
    const salt = dados.subarray(8, 24), iv = dados.subarray(24, 36), tag = dados.subarray(dados.length - 16), corpo = dados.subarray(36, dados.length - 16);
    const d = crypto.createDecipheriv('aes-256-gcm', crypto.scryptSync(senha, salt, 32), iv); d.setAuthTag(tag);
    dados = Buffer.concat([d.update(corpo), d.final()]);
  } catch { console.error('Não foi possível decifrar: senha errada ou ficheiro corrompido/alterado.'); process.exit(1); }
}
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sigep-')), 'restauro.dump');
fs.writeFileSync(tmp, dados, { mode: 0o600 });
const r = spawnSync('pg_restore', ['--clean', '--if-exists', '--no-owner', '--dbname', url, tmp], { stdio: 'inherit' });
fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
console.log(r.status === 0 ? '[restaurar] Concluído.' : '[restaurar] Terminou com avisos/erros (veja acima).');
process.exit(r.status === 0 ? 0 : 1);
