
const { randomUUID } = require('crypto');
const db = require('../database/database');

// Проверка текстового поля
function isValidText(value, maxLength = 255) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

// Проверка URL
function isValidUrl(value) {
  if (typeof value !== 'string') return false;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

// Получить все песни
function getAllTracks(req, res) {
  try {
    const tracks = db.prepare(`
      SELECT tracks.*, genres.name AS genre
      FROM tracks
      LEFT JOIN genres ON tracks.genre_id = genres.id
      ORDER BY tracks.created_at DESC
    `).all();

    res.json(tracks);
  } catch (error) {
    console.error('Get tracks error:', error);
    res.status(500).json({
      error: 'Не удалось получить каталог песен'
    });
  }
}

// Получить одну песню
function getTrackById(req, res) {
  try {
    const track = db.prepare(`
      SELECT tracks.*, genres.name AS genre
      FROM tracks
      LEFT JOIN genres ON tracks.genre_id = genres.id
      WHERE tracks.id = ?
    `).get(req.params.id);

    if (!track) {
      return res.status(404).json({
        error: 'Песня не найдена'
      });
    }

    res.json(track);
  } catch (error) {
    console.error('Get track error:', error);
    res.status(500).json({
      error: 'Не удалось получить песню'
    });
  }
}

// Добавить песню
function createTrack(req, res) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({
        error: 'Некорректные данные запроса'
      });
    }

    const {
      id,
      title,
      artist,
      album,
      genre,
      duration,
      cover,
      source,
      appleUrl
    } = req.body;

    if (!isValidText(title) || !isValidText(artist)) {
      return res.status(400).json({
        error: 'Название песни и исполнитель обязательны (до 255 символов)'
      });
    }

    if (
      duration !== undefined &&
      duration !== null &&
      (!Number.isFinite(Number(duration)) || Number(duration) < 0)
    ) {
      return res.status(400).json({
        error: 'Некорректная продолжительность песни'
      });
    }

    if (album != null && typeof album !== 'string') {
      return res.status(400).json({
        error: 'Некорректное название альбома'
      });
    }

    if (genre != null && typeof genre !== 'string') {
      return res.status(400).json({
        error: 'Некорректный жанр'
      });
    }

    if (cover != null && cover !== '' && !isValidUrl(cover)) {
      return res.status(400).json({
        error: 'Некорректная ссылка на обложку'
      });
    }

    if (appleUrl != null && appleUrl !== '' && !isValidUrl(appleUrl)) {
      return res.status(400).json({
        error: 'Некорректная ссылка Apple'
      });
    }

    if (id !== undefined && !isValidText(id, 100)) {
      return res.status(400).json({
        error: 'Некорректный ID песни'
      });
    }

    let genreId = null;

    if (typeof genre === 'string' && genre.trim()) {
      db.prepare(`
        INSERT OR IGNORE INTO genres (name)
        VALUES (?)
      `).run(genre.trim());

      genreId = db.prepare(`
        SELECT id FROM genres WHERE name = ?
      `).get(genre.trim()).id;
    }

    const trackId = id || randomUUID();

    db.prepare(`
      INSERT INTO tracks (
        id, title, artist, album, genre_id,
        duration, cover, source, apple_url
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      trackId,
      title.trim(),
      artist.trim(),
      album?.trim() || null,
      genreId,
      duration == null ? null : Number(duration),
      cover || null,
      source || 'Apple',
      appleUrl || null
    );

    const newTrack = db.prepare(`
      SELECT tracks.*, genres.name AS genre
      FROM tracks
      LEFT JOIN genres ON tracks.genre_id = genres.id
      WHERE tracks.id = ?
    `).get(trackId);

    res.status(201).json({
      message: 'Песня успешно добавлена',
      track: newTrack
    });

  } catch (error) {
    console.error('Create track error:', error);

    if (error.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
        error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({
        error: 'Такая песня уже существует в каталоге'
      });
    }

    res.status(500).json({
      error: 'Не удалось добавить песню'
    });
  }
}

// Обновить данные песни
function updateTrack(req, res) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({
        error: 'Некорректные данные запроса'
      });
    }

    const { cover, album } = req.body;
    const trackId = req.params.id;

    if (cover === undefined && album === undefined) {
      return res.status(400).json({
        error: 'Нет данных для обновления'
      });
    }

    if (
      cover !== undefined &&
      cover !== null &&
      cover !== '' &&
      !isValidUrl(cover)
    ) {
      return res.status(400).json({
        error: 'Некорректная ссылка на обложку'
      });
    }

    if (
      album !== undefined &&
      album !== null &&
      typeof album !== 'string'
    ) {
      return res.status(400).json({
        error: 'Некорректное название альбома'
      });
    }

    if (typeof album === 'string' && album.length > 255) {
      return res.status(400).json({
        error: 'Название альбома слишком длинное'
      });
    }

    const existingTrack = db.prepare(`
      SELECT id FROM tracks WHERE id = ?
    `).get(trackId);

    if (!existingTrack) {
      return res.status(404).json({
        error: 'Песня не найдена'
      });
    }

    const fields = [];
    const values = [];

    if (cover !== undefined) {
      fields.push('cover = ?');
      values.push(cover || null);
    }

    if (album !== undefined) {
      fields.push('album = ?');
      values.push(album?.trim() || null);
    }

    values.push(trackId);

    db.prepare(`
      UPDATE tracks
      SET ${fields.join(', ')}
      WHERE id = ?
    `).run(...values);

    const updatedTrack = db.prepare(`
      SELECT tracks.*, genres.name AS genre
      FROM tracks
      LEFT JOIN genres ON tracks.genre_id = genres.id
      WHERE tracks.id = ?
    `).get(trackId);

    res.json({
      message: 'Данные песни успешно обновлены',
      track: updatedTrack
    });

  } catch (error) {
    console.error('Update track error:', error);

    res.status(500).json({
      error: 'Не удалось обновить песню'
    });
  }
}

// Удалить песню
function deleteTrack(req, res) {
  try {
    const result = db.prepare(`
      DELETE FROM tracks WHERE id = ?
    `).run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({
        error: 'Песня не найдена'
      });
    }

    res.json({
      message: 'Песня успешно удалена'
    });

  } catch (error) {
    console.error('Delete track error:', error);

    res.status(500).json({
      error: 'Не удалось удалить песню'
    });
  }
}

module.exports = {
  getAllTracks,
  getTrackById,
  createTrack,
  updateTrack,
  deleteTrack
};
