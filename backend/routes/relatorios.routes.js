const router = require('express').Router();
const { wrap } = require('../utils/async');
const contagem = require('../services/contagem.service');
router.get('/dashboard', wrap(async (req, res) => res.json(await contagem.resumo())));
module.exports = router;
