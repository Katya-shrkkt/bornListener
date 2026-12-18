
const API_URL = 'http://localhost:3000/api';
const ARTWORK_CACHE_KEY = 'soundscope-artwork-cache';

// Нормализация текста для сравнения песен.
function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

// Создание ключа для кэша.
function getCacheKey(track) {
  return `${normalizeText(track.artist)}::${normalizeText(track.title)}`;
}

// Получение кэша обложек.
function getArtworkCache() {
  try {
    return JSON.parse(localStorage.getItem(ARTWORK_CACHE_KEY)) || {};
  } catch {
    return {};
  }
}

// Сохранение кэша.
function saveArtworkCache(cache) {
  localStorage.setItem(ARTWORK_CACHE_KEY, JSON.stringify(cache));
}

// Преобразование результата Apple в формат Born Listener.
function formatAppleTrack(item) {
  const artwork = item.artworkUrl100
    ? item.artworkUrl100.replace(/\d+x\d+bb/, '600x600bb')
    : '';

  return {
    id: `apple-${item.trackId}`,
    appleId: item.trackId,
    title: item.trackName || 'Без названия',
    artist: item.artistName || 'Неизвестный исполнитель',
    album: item.collectionName || '',
    genre: item.primaryGenreName || 'Other',
    duration: item.trackTimeMillis
      ? Math.round(item.trackTimeMillis / 60000 * 10) / 10
      : 0,
    cover: artwork,
    source: 'Apple',
    appleUrl: item.trackViewUrl || ''
  };
}

// Запрос к собственному серверу.
async function requestAppleSearch(query) {
  const params = new URLSearchParams({
    term: query
  });

  const response = await fetch(
    `${API_URL}/search?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Ошибка сервера: ${response.status}`);
  }

  return response.json();
}

// Сохранение обложки и альбома в SQLite.
async function saveArtworkToDatabase(track) {
  const response = await fetch(
    `${API_URL}/tracks/${encodeURIComponent(track.id)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        cover: track.cover,
        album: track.album || ''
      })
    }
  );

  if (!response.ok) {
    throw new Error(`Не удалось сохранить обложку: ${response.status}`);
  }

  return response.json();
}

// Поиск точного совпадения песни и исполнителя.
function findExactMatch(results, track) {
  return results.find(item => {
    return (
      normalizeText(item.trackName) === normalizeText(track.title) &&
      normalizeText(item.artistName) === normalizeText(track.artist) &&
      item.artworkUrl100
    );
  });
}

// Поиск обложек для одной песни.
async function findArtwork(track) {
  // Ищем одновременно по названию и исполнителю.
  const query = `${track.title} ${track.artist}`;
  const data = await requestAppleSearch(query);

  const match = findExactMatch(data.results || [], track);

  if (!match) {
    return null;
  }

  return {
    cover: match.artworkUrl100.replace(/\d+x\d+bb/, '600x600bb'),
    album: match.collectionName || ''
  };
}

// Поиск песен через собственный сервер Born Listener.
export async function searchMusic(query) {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return [];
  }

  const data = await requestAppleSearch(trimmedQuery);

  return (data.results || [])
    .filter(item => item.trackName && item.artistName)
    .map(formatAppleTrack);
}

// Поиск и сохранение обложек для существующих записей.
export async function addMissingArtwork(tracks) {
  const cache = getArtworkCache();

  const updatedTracks = tracks.map(track => ({ ...track }));

  for (const track of updatedTracks) {
    // Уже есть настоящая обложка — пропускаем.
    if (
      track.cover &&
      !track.cover.includes('picsum.photos')
    ) {
      continue;
    }

    const key = getCacheKey(track);

    // Используем только кэш с действительно найденной обложкой.
    let artwork = cache[key]?.cover
      ? cache[key]
      : null;

    // Если обложки нет в кэше, ищем её в Apple.
    if (!artwork) {
      try {
        artwork = await findArtwork(track);

        // Не сохраняем null: при следующем запуске можно повторить поиск.
        if (artwork?.cover) {
          cache[key] = artwork;
          saveArtworkCache(cache);
        }
      } catch (error) {
        console.warn(
          `Не удалось найти обложку для ${track.title}:`,
          error
        );

        continue;
      }
    }

    if (!artwork?.cover) {
      continue;
    }

    const updatedTrack = {
      ...track,
      cover: artwork.cover,
      album: artwork.album || track.album || ''
    };

    // Сохраняем изменения в SQLite.
    try {
      await saveArtworkToDatabase(updatedTrack);

      // Обновляем объект для отображения на странице.
      Object.assign(track, updatedTrack);

      console.log(
        `Обложка сохранена: ${track.title} — ${track.artist}`
      );
    } catch (error) {
      console.warn(
        `Не удалось сохранить обложку ${track.title}:`,
        error
      );
    }
  }

  return updatedTracks;
}
