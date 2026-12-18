
const express = require('express');

const router = express.Router();

const {
  searchMusic
} = require('../controllers/appleController');

// Поиск композиций через Apple
router.get('/search', searchMusic);

module.exports = router;
