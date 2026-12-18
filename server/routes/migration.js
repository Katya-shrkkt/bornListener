
const express = require('express');

const router = express.Router();

const {
  migrateLocalStorage
} = require('../controllers/migrationController');

router.post('/', migrateLocalStorage);

module.exports = router;
