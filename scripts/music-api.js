
const ITUNES_API = 'https://itunes.apple.com/search';
const ARTWORK_CACHE_KEY = 'soundscope-artwork-cache';

// Нормализация текста для сравнения песен.
function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Получение кеша обложек.
function getArtworkCache() {
  try {
    return JSON.parse(localStorage.getItem(ARTWORK_CACHE_KEY)) || {};
  } catch {
    return {};
  }
}

// Сохранение кеша.
function saveArtworkCache(cache) {
  localStorage.setItem(ARTWORK_CACHE_KEY, JSON.stringify(cache));
}

// Преобразование результата Apple в формат SoundScope.
function formatAppleTrack(item) {
  const artwork = item.artworkUrl100
    ? item.artworkUrl100.replace('100x100bb', '600x600bb')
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

// Поиск песен через Apple.
export async function searchMusic(query) {
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return [];
  }

  const params = new URLSearchParams({
    term: trimmedQuery,
    entity: 'song',
    limit: '20',
    country: 'US'
  });

  const response = await fetch(
    `${ITUNES_API}?${params.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Ошибка Apple API: ${response.status}`);
  }

  const data = await response.json();

  return (data.results || [])
    .filter(item => item.trackName && item.artistName)
    .map(formatAppleTrack);
}

// Поиск обложек для существующих записей.
export async function addMissingArtwork(tracks) {
  const cache = getArtworkCache();
  const updatedTracks = tracks.map(track => ({ ...track }));

  const tracksWithoutArtwork = updatedTracks.filter(track => {
    return (
      !track.cover ||
      track.cover.includes('picsum.photos')
    );
  });

  const artists = [...new Set(
    tracksWithoutArtwork.map(track => track.artist)
  )];

  for (const artist of artists) {
    const artistTracks = tracksWithoutArtwork.filter(
      track => track.artist === artist
    );

    const tracksToSearch = artistTracks.filter(track => {
      const key = `${artist}::${track.title}`;

      return !Object.prototype.hasOwnProperty.call(cache, key);
    });

    if (tracksToSearch.length > 0) {
      try {
        const params = new URLSearchParams({
          term: artist,
          entity: 'song',
          limit: '200',
          country: 'US'
        });

        const response = await fetch(
          `${ITUNES_API}?${params.toString()}`
        );

        if (!response.ok) {
          throw new Error(`Ошибка Apple API: ${response.status}`);
        }

        const data = await response.json();

        for (const track of tracksToSearch) {
          const result = (data.results || []).find(item => {
            return (
              normalizeText(item.artistName) === normalizeText(artist) &&
              normalizeText(item.trackName) === normalizeText(track.title)
            );
          });

          const key = `${artist}::${track.title}`;

          cache[key] = result
            ? {
                cover: result.artworkUrl100
                  ? result.artworkUrl100.replace('100x100bb', '600x600bb')
                  : '',
                album: result.collectionName || ''
              }
            : null;
        }

        saveArtworkCache(cache);
      } catch (error) {
        console.warn(
          `Не удалось получить обложки для ${artist}:`,
          error
        );
      }
    }
  }

  return updatedTracks.map(track => {
    const key = `${track.artist}::${track.title}`;
    const artwork = cache[key];

    if (artwork?.cover) {
      return {
        ...track,
        cover: artwork.cover,
        album: artwork.album
      };
    }

    if (track.cover?.includes('picsum.photos')) {
      return {
        ...track,
        cover: ''
      };
    }

    return track;
  });
}
