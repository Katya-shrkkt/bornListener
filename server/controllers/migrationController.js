
const { randomUUID } = require('crypto');
const db = require('../database/database');

const LIMITS = {
  catalog: 5000,
  history: 10000,
  title: 255,
  artist: 255,
  album: 255,
  genre: 100,
  source: 100
};

// Проверка обычного объекта.
function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

// Проверка текстового значения.
function isValidText(value, maxLength, required = false) {
  if (typeof value !== 'string') {
    return false;
  }

  const text = value.trim();

  if (required && !text) {
    return false;
  }

  return text.length <= maxLength;
}

// Проверка URL.
function isValidUrl(value) {
  if (value === null || value === undefined || value === '') {
    return true;
  }

  if (typeof value !== 'string' || value.length > 2048) {
    return false;
  }

  try {
    const url = new URL(value);

    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

// Проверка продолжительности.
function isValidDuration(value) {
  if (value === null || value === undefined || value === '') {
    return true;
  }

  const duration = Number(value);

  return (
    Number.isFinite(duration) &&
    duration >= 0 &&
    duration <= 10000
  );
}

// Проверка даты YYYY-MM-DD.
function isValidDate(value) {
  if (value === null || value === undefined || value === '') {
    return true;
  }

  if (typeof value !== 'string') {
    return false;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }

  // Допускаем полный формат даты ISO.
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return false;
  }

  return !Number.isNaN(Date.parse(value));
}

// Проверка каталога.
function validateTrack(track) {
  if (!isPlainObject(track)) {
    return false;
  }

  return (
    isValidText(track.title, LIMITS.title, true) &&
    isValidText(track.artist, LIMITS.artist, true) &&
    isValidText(track.album ?? '', LIMITS.album) &&
    isValidText(track.genre ?? '', LIMITS.genre) &&
    isValidText(track.source ?? 'Apple', LIMITS.source) &&
    isValidDuration(track.duration) &&
    isValidUrl(track.cover) &&
    isValidUrl(track.appleUrl ?? track.apple_url)
  );
}

function migrateLocalStorage(req, res) {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({
        error: 'Тело запроса должно быть объектом'
      });
    }

    const { catalog, history } = req.body;

    if (!Array.isArray(catalog) || !Array.isArray(history)) {
      return res.status(400).json({
        error: 'Каталог и история должны быть массивами'
      });
    }

    if (
      catalog.length > LIMITS.catalog ||
      history.length > LIMITS.history
    ) {
      return res.status(413).json({
        error: 'Слишком много записей для одной миграции'
      });
    }

    // Проверяем все песни до начала транзакции.
    for (const track of catalog) {
      if (!validateTrack(track)) {
        return res.status(400).json({
          error: 'Каталог содержит некорректные данные песни'
        });
      }
    }

    // Проверяем все записи истории.
    for (const listening of history) {
      if (!isPlainObject(listening)) {
        return res.status(400).json({
          error: 'История содержит некорректную запись'
        });
      }

      if (
        !isValidText(listening.trackId, 255, true) ||
        !isValidDate(listening.listenedAt ?? listening.date)
      ) {
        return res.status(400).json({
          error: 'История содержит некорректный ID песни или дату'
        });
      }
    }

    const migrate = db.transaction(() => {
      const trackIdMap = new Map();

      let addedTracks = 0;
      let addedHistory = 0;

      for (const track of catalog) {
        const originalId = String(track.id || randomUUID());

        let existing = db.prepare(`
          SELECT id, title, artist
          FROM tracks
          WHERE id = ?
        `).get(originalId);

        let trackId = originalId;

        if (
          existing &&
          (
            existing.title !== track.title ||
            existing.artist !== track.artist
          )
        ) {
          trackId = randomUUID();
          existing = null;
        }

        if (!existing) {
          existing = db.prepare(`
            SELECT id
            FROM tracks
            WHERE LOWER(TRIM(title)) = LOWER(TRIM(?))
              AND LOWER(TRIM(artist)) = LOWER(TRIM(?))
          `).get(track.title, track.artist);
        }

        if (existing) {
          trackId = existing.id;
        } else {
          let genreId = null;

          if (track.genre) {
            db.prepare(`
              INSERT OR IGNORE INTO genres (name)
              VALUES (?)
            `).run(track.genre.trim());

            const genre = db.prepare(`
              SELECT id FROM genres WHERE name = ?
            `).get(track.genre.trim());

            genreId = genre?.id ?? null;
          }

          db.prepare(`
            INSERT INTO tracks (
              id,
              title,
              artist,
              album,
              genre_id,
              duration,
              cover,
              source,
              apple_url
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            trackId,
            track.title.trim(),
            track.artist.trim(),
            track.album?.trim() || null,
            genreId,
            track.duration === '' || track.duration == null
              ? null
              : Number(track.duration),
            track.cover || null,
            track.source?.trim() || 'Apple',
            track.appleUrl || track.apple_url || null
          );

          addedTracks++;
        }

        trackIdMap.set(originalId, trackId);
      }

      for (const listening of history) {
        const originalTrackId = String(listening.trackId);
        const trackId = trackIdMap.get(originalTrackId);

        if (!trackId) {
          continue;
        }

        const listeningId = String(listening.id || randomUUID());

        const existingListening = db.prepare(`
          SELECT id
          FROM listening_history
          WHERE id = ?
        `).get(listeningId);

        if (existingListening) {
          continue;
        }

        db.prepare(`
          INSERT INTO listening_history (
            id,
            track_id,
            listened_at
          )
          VALUES (?, ?, ?)
        `).run(
          listeningId,
          trackId,
          listening.listenedAt || listening.date || null
        );

        addedHistory++;
      }

      return {
        addedTracks,
        addedHistory
      };
    });

    const result = migrate();

    res.json({
      message: 'Перенос данных завершён',
      ...result
    });

  } catch (error) {
    console.error('Migration error:', error);

    res.status(500).json({
      error: 'Не удалось перенести данные'
    });
  }
}

module.exports = {
  migrateLocalStorage
};
