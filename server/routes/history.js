
const express = require('express');

const router = express.Router();

const {
  getListeningHistory,
  createListeningRecord,
  deleteListeningRecord
} = require('../controllers/historyController');

// Получить историю
router.get('/', getListeningHistory);

// Добавить прослушивание
router.post('/', createListeningRecord);

// Удалить запись истории
router.delete('/:id', deleteListeningRecord);

module.exports = router;
