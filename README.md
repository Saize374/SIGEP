# SIGEP – Sistema de Gestão Penitenciária Local (núcleo)

Node.js + Express + PostgreSQL + Prisma, frontend HTML/CSS/JS puro.
O servidor arranca a partir da **pasta principal**: `server.js`.

```
SIGEP/
├─ server.js          ← ponto de entrada (npm start)
├─ package.json  .env  .npmrc
├─ backend/           app, rotas, serviços, middlewares
├─ frontend/          páginas e scripts
├─ prisma/            schema.prisma e seed.js
├─ scripts/           diagnostico.js
└─ backups/
```

## Instalar (Windows / PowerShell, dentro da pasta SIGEP)

1. **PostgreSQL**: crie o utilizador e a base de dados (no `psql`, como `postgres`):
   ```sql
   CREATE USER sigep WITH PASSWORD 'a_sua_senha';
   CREATE DATABASE sigep OWNER sigep;
   ```
2. **Configuração**: `Copy-Item .env.example .env` e edite o `.env` (guarde em UTF-8).
   Troque `SENHA` pela senha real e defina `SESSION_SECRET` e `SEED_PASSWORD` (mín. 10 caracteres).
3. `npm install`
4. `npx prisma db push` (cria as tabelas, incluindo a das sessões).
   **Se já tinha a versão anterior** (ficheiros em `storage/`): `npx prisma db push --accept-data-loss` — remove as colunas antigas `fotoPath` e `caminho`.
   Fotografias e documentos antigos não são migrados (eram dados de teste): carregue-os de novo ou apague esses registos.
5. `npm run seed` (dados FICTÍCIOS e 4 utilizadores: admin, diretor, agente, consulta; senha = SEED_PASSWORD)
6. `npm run diagnostico` (confirma que está tudo certo)
7. `npm start` → http://localhost:3000

Se algo falhar, `npm run diagnostico` diz exatamente o que falta. O `server.js` também mostra mensagens claras
(dependências em falta, `.env` em falta, PostgreSQL inacessível, tabelas por criar, porta ocupada).

## Problemas de rede (`npm error code ETIMEDOUT`)

O erro `network request to https://registry.npmjs.org/... failed` significa que o computador não conseguiu aceder
ao registo do npm. Não é um erro do projeto. Experimente, por ordem:

1. Teste o acesso: `curl.exe -I https://registry.npmjs.org/` (deve responder `200`).
2. Proxy mal configurado: `npm config get proxy` e `npm config get https-proxy`; se aparecer algo que não usa,
   `npm config delete proxy` e `npm config delete https-proxy`.
3. Mude o DNS do Windows para `1.1.1.1` / `8.8.8.8`, desligue VPN/antivírus temporariamente, ou use outra rede (ex.: partilha de dados do telemóvel).
4. Tente de novo: o `.npmrc` do projeto já aumenta o tempo limite e as tentativas.
5. O Prisma também descarrega ficheiros de `binaries.prisma.sh`. Se só essa parte falhar, ou se o registo oficial estiver bloqueado, use um espelho:
   ```powershell
   $env:PRISMA_ENGINES_MIRROR="https://registry.npmmirror.com/-/binary/prisma"
   npm install --registry=https://registry.npmmirror.com
   ```
6. Quando o `npm install` terminar sem erros, aparece a pasta `node_modules`. Só então use `npm start`.
   (O erro `Cannot find module 'dotenv'` acontece sempre que se arranca sem `npm install` completo.)

## Regras implementadas
- Cadastro nunca é apagado: muda a situação (PRESENTE, SOLTO, TRANSFERIDO).
- Movimentações nascem PENDENTES; só as CONFIRMADAS por **outro** utilizador (Diretor/Admin) alteram o total.
- Confirmação em transação, com atualização condicional (sem duplicação).
- Argon2id, sessões em PostgreSQL (cookie httpOnly/sameSite), rate limit no login, helmet, auditoria de ações.

## Fotografias e documentos (guardados no PostgreSQL)
- **Nada é escrito em disco.** A fotografia fica em `Recluso.fotoDados` e cada documento em `Documento.dados` (colunas `bytea`). A pasta `storage/` já não é usada e pode ser apagada.
- **Entrada / transferência recebida:** a fotografia é obrigatória (JPEG ou PNG, máx. 5 MB): carregue um ficheiro, arraste-o para a zona de fotografia ou use «Usar a câmara». Na entrada, o mandado de condução é obrigatório.
- **Soltura:** é obrigatório carregar a foto ou o documento da soltura (JPEG, PNG ou PDF, máx. 5 MB).
- O tipo de ficheiro é validado pelo **conteúdo** (magic bytes). Só se abrem com sessão iniciada e a abertura de documentos fica na auditoria.
- Os bytes nunca vão nas listas nem no JSON da ficha: são servidos em `/api/ficheiros/recluso/:id/foto` e `/api/ficheiros/documentos/:id`.
- **A câmara só funciona em `localhost` ou HTTPS.** O carregamento de ficheiros funciona sempre.
- Cópias de segurança: como os ficheiros estão na base de dados, o `pg_dump` já os inclui. A base cresce com as fotografias, por isso vigie o espaço (Neon: limite do plano).

## Ficha individual do recluso
Na lista de reclusos, «Ver ficha» (ou clicar no recluso na página Movimentações) abre `recluso.html?id=...` com: fotografia, código, nome, data de nascimento e idade, situação, estabelecimento, bloco/cela, processos (número, tribunal, crime, pena), histórico completo de movimentações (com quem registou e quem confirmou) e documentos (visíveis só a Admin, Diretor e Agente).

## Apagar (só ADMIN)
- **Recluso:** botão «Apagar» na lista; exige escrever o código do recluso. Remove do PostgreSQL o recluso, os processos, as movimentações e os documentos (a fotografia e os documentos vão junto, por estarem nas próprias linhas). A ação fica na auditoria.
- **Utilizador:** página «Utilizadores» (criar, ativar/desativar, apagar). Não pode apagar-se a si próprio nem o último administrador ativo. Quem tem movimentações no histórico só pode ser **desativado**. As sessões do utilizador são terminadas e a auditoria mantém-se.

## Antes de usar em produção
- HTTPS num proxy da rede local; depois defina no `.env`: `USAR_HTTPS=true`, `TRUST_PROXY=1` e `NODE_ENV=production`.
  (Sem HTTPS, deixe `USAR_HTTPS=false`, senão o navegador não guarda o cookie de login.)
- Cópias de segurança encriptadas em `backups/`, PostgreSQL sem acesso direto e autorização institucional para dados reais.
  Use apenas dados fictícios até lá.
- Para versionar a base de dados em produção, use migrações: `npm run migrate` (o utilizador PostgreSQL precisa de permissão `CREATEDB`) e `npm run deploy`.
