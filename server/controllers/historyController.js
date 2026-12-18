
const { randomUUID } = require('crypto');
const db = require('../database/database');

// Проверка даты в формате YYYY-MM-DD.
// Проверка не зависит от часового пояса.
function isValidDate(date) {
  if (
    typeof date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return false;
  }

  const [year, month, day] = date.split('-').map(Number);

  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  return (
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day
  );
}


// Получить всю историю прослушиваний
function getListeningHistory(req, res) {
  try {
    const history = db.prepare(`
      SELECT
        listening_history.id,
        listening_history.track_id,
        listening_history.listened_at,
        tracks.title,
        tracks.artist,
        tracks.album,
        tracks.duration,
        tracks.cover,
        genres.name AS genre
      FROM listening_history
      JOIN tracks ON listening_history.track_id = tracks.id
      LEFT JOIN genres ON tracks.genre_id = genres.id
      ORDER BY listening_history.listened_at DESC
    `).all();

    res.json(history);

  } catch (error) {
    console.error('Get history error:', error);

    res.status(500).json({
      error: 'Не удалось получить историю прослушиваний'
    });
  }
}


// Добавить прослушивание
function createListeningRecord(req, res) {
  try {
    const { trackId, date } = req.body || {};

    // Проверяем ID песни.
    if (typeof trackId !== 'string' || !trackId.trim()) {
      return res.status(400).json({
        error: 'Необходимо указать ID песни'
      });
    }

    // Проверяем существование песни.
    const track = db.prepare(`
      SELECT id FROM tracks WHERE id = ?
    `).get(trackId.trim());

    if (!track) {
      return res.status(404).json({
        error: 'Песня не найдена в каталоге'
      });
    }

    // Проверяем переданную дату.
    if (date !== undefined && !isValidDate(date)) {
      return res.status(400).json({
        error: 'Некорректная дата прослушивания'
      });
    }

    const historyId = randomUUID();

    // Сохраняем выбранную дату или текущую дату.
    const listenedAt = date || new Date().toISOString();

    db.prepare(`
      INSERT INTO listening_history (
        id,
        track_id,
        listened_at
      )
      VALUES (?, ?, ?)
    `).run(
      historyId,
      trackId.trim(),
      listenedAt
    );

    // Получаем созданную запись.
    const record = db.prepare(`
      SELECT
        listening_history.id,
        listening_history.track_id,
        listening_history.listened_at,
        tracks.title,
        tracks.artist,
        tracks.album,
        tracks.duration,
        tracks.cover,
        genres.name AS genre
      FROM listening_history
      JOIN tracks ON listening_history.track_id = tracks.id
      LEFT JOIN genres ON tracks.genre_id = genres.id
      WHERE listening_history.id = ?
    `).get(historyId);

    res.status(201).json({
      message: 'Прослушивание успешно записано',
      record
    });

  } catch (error) {
    console.error('Create history error:', error);

    res.status(500).json({
      error: 'Не удалось записать прослушивание'
    });
  }
}


// Удалить запись из истории
function deleteListeningRecord(req, res) {
  try {
    const result = db.prepare(`
      DELETE FROM listening_history
      WHERE id = ?
    `).run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({
        error: 'Запись истории не найдена'
      });
    }

    res.json({
      message: 'Запись истории успешно удалена'
    });

  } catch (error) {
    console.error('Delete history error:', error);

    res.status(500).json({
      error: 'Не удалось удалить запись истории'
    });
  }
}


module.exports = {
  getListeningHistory,
  createListeningRecord,
  deleteListeningRecord
};
