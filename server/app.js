
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const db = require('./database/database');

const tracksRouter = require('./routes/tracks');
const historyRouter = require('./routes/history');
const appleRouter = require('./routes/apple');
const migrationRouter = require('./routes/migration');

const app = express();

// Защитные HTTP-заголовки.
app.use(helmet());

// Разрешённый адрес frontend.
const allowedOrigins = [
  'http://127.0.0.1:5500'
];

// Настройка CORS.
app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type']
}));

// Ограничение размера JSON-запроса.
app.use(express.json({
  limit: '100kb'
}));

// Главная страница API.
app.get('/api', (req, res) => {
  res.json({
    message: 'Welcome to Born Listener API!',
    status: 'Server is running'
  });
});

// Проверка сервера и базы данных.
app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();

    res.json({
      project: 'Born Listener',
      server: 'OK',
      database: 'Connected',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Health check error:', error);

    res.status(503).json({
      project: 'Born Listener',
      server: 'OK',
      database: 'Unavailable'
    });
  }
});

// Получение списка жанров.
app.get('/api/genres', (req, res) => {
  try {
    const genres = db.prepare(`
      SELECT * FROM genres
      ORDER BY name
    `).all();

    res.json(genres);

  } catch (error) {
    console.error('Get genres error:', error);

    res.status(500).json({
      error: 'Не удалось получить список жанров'
    });
  }
});

// Подключение маршрутов API.
app.use('/api/tracks', tracksRouter);
app.use('/api/history', historyRouter);
app.use('/api', appleRouter);
app.use('/api/migration', migrationRouter);

// Обработка неизвестных маршрутов.
app.use('/api', (req, res) => {
  res.status(404).json({
    error: 'API-маршрут не найден'
  });
});

// Обработка ошибок JSON и других ошибок Express.
app.use((error, req, res, next) => {
  console.error('API error:', error.message);

  if (res.headersSent) {
    return next(error);
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Размер запроса превышает допустимый лимит'
    });
  }

  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).json({
      error: 'Некорректный JSON'
    });
  }

  res.status(500).json({
    error: 'Внутренняя ошибка сервера'
  });
});

module.exports = app;
