
function normalizeText(value) {
  return String(value || '').trim().toLowerCase();
}

// Общее количество прослушиваний.
export function getTotalListens(tracks) {
  return tracks.length;
}

// Общее время прослушивания в минутах.
export function getTotalTime(tracks) {
  return tracks.reduce((total, track) => {
    return total + (Number(track.duration) || 0);
  }, 0);
}

// Количество уникальных исполнителей.
export function getUniqueArtistsCount(tracks) {
  const artists = tracks
    .map(track => normalizeText(track.artist))
    .filter(Boolean);

  return new Set(artists).size;
}

// Самый популярный жанр.
export function getFavoriteGenre(tracks) {
  if (tracks.length === 0) return '—';

  const counts = {};

  tracks.forEach(track => {
    const genre = track.genre || 'Other';
    counts[genre] = (counts[genre] || 0) + 1;
  });

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])[0][0];
}

// Топ исполнителей.
export function getTopArtists(tracks, limit = 3) {
  const counts = new Map();

  tracks.forEach(track => {
    const artist = track.artist || 'Неизвестный исполнитель';
    const key = normalizeText(artist);

    if (!counts.has(key)) {
      counts.set(key, {
        artist,
        count: 0
      });
    }

    counts.get(key).count++;
  });

  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

// Статистика по жанрам.
export function getGenreStats(tracks) {
  const counts = {};

  tracks.forEach(track => {
    const genre = track.genre || 'Other';
    counts[genre] = (counts[genre] || 0) + 1;
  });

  return Object.entries(counts)
    .map(([genre, count]) => ({
      genre,
      count,
      percentage: tracks.length
        ? Math.round((count / tracks.length) * 100)
        : 0
    }))
    .sort((a, b) => b.count - a.count);
}

// Самые популярные композиции.
export function getPopularTracks(tracks, limit = 5) {
  const counts = new Map();

  tracks.forEach(track => {
    const key = `${normalizeText(track.title)}|||${normalizeText(track.artist)}`;

    if (!counts.has(key)) {
      counts.set(key, {
        title: track.title,
        artist: track.artist,
        count: 0
      });
    }

    counts.get(key).count++;
  });

  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
