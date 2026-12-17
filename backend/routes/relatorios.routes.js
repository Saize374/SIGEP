const router = require('express').Router();
const { wrap } = require('../utils/async');
const contagem = require('../services/contagem.service');
const motivos = require('../utils/motivos');

router.get('/dashboard', wrap(async (req, res) => res.json(await contagem.resumo(req.session.user.estabelecimentoId))));
// Lista de motivos de entrada e saída (o frontend não repete a lista).
router.get('/motivos', (req, res) => res.json({ entrada: motivos.lista(motivos.ENTRADA), saida: motivos.lista(motivos.SAIDA), permitidos: motivos.PERMITIDOS }));
module.exports = router;
