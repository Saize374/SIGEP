// DADOS FICTÍCIOS: não usar dados reais sem autorização institucional.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');
const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_PERMITIR !== 'sim') throw new Error('Seed bloqueado em produção (cria utilizadores de teste). Só para testes: defina SEED_PERMITIR=sim.');
  const senha = process.env.SEED_PASSWORD;
  if (!senha || senha.length < 10) throw new Error('Defina SEED_PASSWORD no .env (mínimo 10 caracteres).');
  if ((await prisma.usuario.count()) > 0) { console.log('A base de dados já tem utilizadores: seed ignorado (nada foi alterado).'); return; }

  const est = await prisma.estabelecimento.create({ data: { nome: 'Estabelecimento Penitenciário (fictício)', provincia: 'Nampula' } });
  const bloco = await prisma.bloco.create({ data: { nome: 'Bloco A', estabelecimentoId: est.id } });
  const cela = await prisma.cela.create({ data: { codigo: 'A-01', capacidade: 20, blocoId: bloco.id } });
  const senhaHash = await argon2.hash(senha, { type: argon2.argon2id });
  for (const [username, nome, perfil] of [['admin', 'Administrador', 'ADMIN'], ['diretor', 'Diretor de Teste', 'DIRETOR'], ['agente', 'Agente de Teste', 'AGENTE'], ['consulta', 'Consulta de Teste', 'CONSULTA']])
    await prisma.usuario.create({ data: { username, nome, perfil, senhaHash, estabelecimentoId: est.id } });
  // Mistura de sexo, nacionalidade e situação jurídica nos dados de teste.
  for (let i = 1; i <= 10; i++) {
    const condenado = i % 3 === 0;
    await prisma.recluso.create({ data: {
      codigo: `REC-2026-${String(i).padStart(5, '0')}`, nome: `Recluso Fictício ${i}`, situacao: 'PRESENTE', estabelecimentoId: est.id, celaId: cela.id,
      sexo: i === 10 ? 'FEMININO' : 'MASCULINO', estrangeiro: i === 7, regime: condenado ? 'CONDENADO' : 'PREVENTIVO',
      processos: { create: { numero: `2026/${String(i).padStart(5, '0')}`, tribunal: 'Tribunal Judicial (fictício)', crime: 'Crime fictício', pena: condenado ? `${i} anos de prisão` : null } },
    } });
  }
  console.log('Seed concluído (dados fictícios). Utilizadores: admin, diretor, agente, consulta.');
}

main()
  .catch((e) => {
    const c = e.errorCode || e.code;
    if (c === 'P2021') console.error('As tabelas não existem. Execute primeiro: npx prisma db push');
    else console.error('Seed falhou:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
