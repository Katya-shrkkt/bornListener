
const Database = require('better-sqlite3');
const path = require('path');

// Создаём файл базы данных
const dbPath = path.join(__dirname, 'born-listener.db');
const db = new Database(dbPath);

// Включаем проверку связей между таблицами
db.pragma('foreign_keys = ON');

// Таблица музыкальных жанров
db.exec(`
  CREATE TABLE IF NOT EXISTS genres (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );
`);

// Таблица песен
db.exec(`
  CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    album TEXT,
    genre_id INTEGER,
    duration REAL,
    cover TEXT,
    source TEXT,
    apple_url TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (genre_id)
      REFERENCES genres(id)
      ON DELETE SET NULL
  );
`);

// Таблица истории прослушиваний
db.exec(`
  CREATE TABLE IF NOT EXISTS listening_history (
    id TEXT PRIMARY KEY,
    track_id TEXT NOT NULL,
    listened_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (track_id)
      REFERENCES tracks(id)
      ON DELETE CASCADE
  );
`);

// Добавляем начальные жанры
const genres = [
  'Pop',
  'K-pop',
  'Indie',
  'Rock',
  'Hip-Hop',
  'Electronic',
  'R&B',
  'Alternative',
  'Other'
];

const insertGenre = db.prepare(`
  INSERT OR IGNORE INTO genres (name)
  VALUES (?)
`);

const addGenres = db.transaction((items) => {
  for (const genre of items) {
    insertGenre.run(genre);
  }
});

addGenres(genres);

console.log('Born Listener database connected!');

module.exports = db;
