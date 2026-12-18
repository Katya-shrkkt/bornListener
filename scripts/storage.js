// Адрес backend API
const API_URL = 'http://localhost:3000/api';


// --------------------------------------------------
// ОБЩАЯ ФУНКЦИЯ ДЛЯ ЗАПРОСОВ
// --------------------------------------------------

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,

    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || 'Ошибка обращения к серверу'
    );
  }

  return data;
}


// --------------------------------------------------
// ПОЛУЧЕНИЕ КАТАЛОГА
// --------------------------------------------------

export async function getCatalog() {
  const catalog = await apiRequest('/tracks');

  return catalog.map(track => ({
    ...track,
    id: String(track.id),
    genre: track.genre || 'Other',
    duration: Number(track.duration) || 0,
    cover: track.cover || ''
  }));
}


// --------------------------------------------------
// ПОЛУЧЕНИЕ ИСТОРИИ
// --------------------------------------------------

export async function getTracks() {
  const history = await apiRequest('/history');

  return history.map(record => ({
    id: String(record.id),

    trackId: String(record.track_id),

    title: record.title || 'Без названия',
    artist: record.artist || 'Неизвестный исполнитель',
    album: record.album || '',
    genre: record.genre || 'Other',

    duration: Number(record.duration) || 0,
    cover: record.cover || '',

    listenedAt: record.listened_at || null,

    date: record.listened_at
      ? record.listened_at.slice(0, 10)
      : ''
  }));
}


// --------------------------------------------------
// ПОИСК ИДЕНТИЧНЫХ ПЕСЕН
// --------------------------------------------------

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function getTrackKey(track) {
  return `${normalizeText(track.artist)}::${normalizeText(track.title)}`;
}


// --------------------------------------------------
// ДОБАВЛЕНИЕ ПЕСНИ В КАТАЛОГ
// --------------------------------------------------

export async function addCatalogTrack(track) {
  const catalog = await getCatalog();

  const existingTrack = catalog.find(item => {
    return getTrackKey(item) === getTrackKey(track);
  });

  // Если песня уже есть, повторно не добавляем
  if (existingTrack) {
    return existingTrack;
  }

  const response = await apiRequest('/tracks', {
    method: 'POST',

    body: JSON.stringify({
      id: track.id || undefined,
      title: track.title,
      artist: track.artist,
      album: track.album || '',
      genre: track.genre || 'Other',
      duration: Number(track.duration) || 0,
      cover: track.cover || '',
      source: track.source || 'Apple',
      appleUrl: track.appleUrl || track.trackViewUrl || null
    })
  });

  return {
    ...response.track,
    id: String(response.track.id)
  };
}


// --------------------------------------------------
// ДОБАВЛЕНИЕ ПРОСЛУШИВАНИЯ
// --------------------------------------------------

export async function addListening(trackId, date = null) {
  const response = await apiRequest('/history', {
    method: 'POST',

    body: JSON.stringify({
      trackId: String(trackId),
      date: date || undefined
    })
  });

  return response.record;
}


// --------------------------------------------------
// УДАЛЕНИЕ ПРОСЛУШИВАНИЯ
// --------------------------------------------------

export async function deleteTrack(id) {
  return apiRequest(
    `/history/${encodeURIComponent(id)}`,
    {
      method: 'DELETE'
    }
  );
}
