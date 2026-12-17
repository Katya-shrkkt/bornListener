
const CATALOG_KEY = 'soundscope-catalog';
const HISTORY_KEY = 'soundscope-history';
const OLD_STORAGE_KEY = 'soundscope-tracks';

// Приводим названия к единому формату.
function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

// Создаём ID песни.
function createTrackId() {
  return `track-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Создаём ID прослушивания.
function createListeningId() {
  return `listen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Создаём ключ для поиска одинаковых песен.
function getTrackKey(track) {
  return `${normalizeText(track.artist)}::${normalizeText(track.title)}`;
}

// Безопасно читаем JSON.
function readArray(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error(`Ошибка чтения ${key}:`, error);
    return [];
  }
}

// Создаём каталог и историю из старых данных.
function convertOldData(oldTracks) {
  const catalog = [];
  const history = [];
  const trackMap = new Map();

  oldTracks.forEach((oldTrack, index) => {
    const key = getTrackKey(oldTrack);

    let catalogTrack = trackMap.get(key);

    if (!catalogTrack) {
      catalogTrack = {
        id: `track-${index + 1}`,
        title: oldTrack.title || 'Без названия',
        artist: oldTrack.artist || 'Неизвестный исполнитель',
        genre: oldTrack.genre || 'Other',
        duration: Number(oldTrack.duration) || 0,
        cover: oldTrack.cover || '',
        album: oldTrack.album || ''
      };

      catalog.push(catalogTrack);
      trackMap.set(key, catalogTrack);
    }

    history.push({
      id: oldTrack.id ?? createListeningId(),
      trackId: catalogTrack.id,
      date: oldTrack.date || new Date().toISOString().slice(0, 10),
      listenedAt: oldTrack.listenedAt || null
    });
  });

  return { catalog, history };
}

// Инициализация хранилища и перенос старых данных.
function initializeStorage() {
  const catalogExists = localStorage.getItem(CATALOG_KEY) !== null;
  const historyExists = localStorage.getItem(HISTORY_KEY) !== null;

  if (catalogExists && historyExists) {
    return;
  }

  const oldData = localStorage.getItem(OLD_STORAGE_KEY);

  let converted = { catalog: [], history: [] };

  if (oldData !== null) {
    try {
      const oldTracks = JSON.parse(oldData);

      if (Array.isArray(oldTracks)) {
        converted = convertOldData(oldTracks);
      }
    } catch (error) {
      console.error('Ошибка переноса старых данных:', error);
    }
  }

  // Уже существующие данные не перезаписываем.
  if (!catalogExists) {
    localStorage.setItem(
      CATALOG_KEY,
      JSON.stringify(converted.catalog)
    );
  }

  if (!historyExists) {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(converted.history)
    );
  }
}

// Получаем каталог песен.
export function getCatalog() {
  initializeStorage();
  return readArray(CATALOG_KEY);
}

// Сохраняем каталог.
export function saveCatalog(catalog) {
  localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog));
}

// Получаем историю прослушиваний.
export function getHistory() {
  initializeStorage();
  return readArray(HISTORY_KEY);
}

// Сохраняем историю.
export function saveHistory(history) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

// Добавляем песню в каталог без дубликатов.
export function addCatalogTrack(track) {
  const catalog = getCatalog();

  const existingTrack = catalog.find(item => {
    return getTrackKey(item) === getTrackKey(track);
  });

  if (existingTrack) {
    // Обновляем обложку, если она появилась позднее.
    if (!existingTrack.cover && track.cover) {
      existingTrack.cover = track.cover;
      saveCatalog(catalog);
    }

    return existingTrack;
  }

  const newTrack = {
    ...track,
    id: track.id || createTrackId()
  };

  catalog.push(newTrack);
  saveCatalog(catalog);

  return newTrack;
}

// Добавляем отдельное прослушивание песни.
export function addListening(
  trackId,
  date = new Date().toISOString().slice(0, 10)
) {
  const catalog = getCatalog();

  const trackExists = catalog.some(
    track => String(track.id) === String(trackId)
  );

  if (!trackExists) {
    console.error('Такой песни нет в каталоге.');
    return null;
  }

  const history = getHistory();

  const listening = {
    id: createListeningId(),
    trackId,
    date,
    listenedAt: new Date().toISOString()
  };

  history.push(listening);
  saveHistory(history);

  return listening;
}

// Получаем историю вместе с данными о песнях.
export function getListeningHistory() {
  const catalog = getCatalog();
  const history = getHistory();

  return history.map(listening => {
    const track = catalog.find(
      item => String(item.id) === String(listening.trackId)
    );

    if (!track) return null;

    return {
      ...track,
      ...listening,
      trackId: listening.trackId
    };
  }).filter(Boolean);
}

// Удаляем одно прослушивание.
export function deleteListening(id) {
  const history = getHistory();

  const updatedHistory = history.filter(
    listening => String(listening.id) !== String(id)
  );

  saveHistory(updatedHistory);
}

// Удаляем песню из каталога, только если её не слушали.
export function deleteCatalogTrack(id) {
  const history = getHistory();

  const hasHistory = history.some(
    listening => String(listening.trackId) === String(id)
  );

  if (hasHistory) {
    return false;
  }

  const catalog = getCatalog();

  const updatedCatalog = catalog.filter(
    track => String(track.id) !== String(id)
  );

  saveCatalog(updatedCatalog);

  return true;
}

// --------------------------------------------------
// СОВМЕСТИМОСТЬ СО СТАРЫМ main.js
// --------------------------------------------------

// Возвращаем историю в прежнем формате.
export function getTracks() {
  return getListeningHistory();
}

// Сохраняем старые записи, не стирая существующую историю.
export function saveTracks(tracks) {
  const catalog = getCatalog();
  const history = getHistory();

  tracks.forEach(oldTrack => {
    let catalogTrack = catalog.find(
      track => getTrackKey(track) === getTrackKey(oldTrack)
    );

    if (!catalogTrack) {
      catalogTrack = {
        ...oldTrack,
        id: createTrackId()
      };

      catalog.push(catalogTrack);
    } else {
      // Обновляем информацию, например найденную обложку.
      Object.assign(catalogTrack, {
        ...oldTrack,
        id: catalogTrack.id
      });
    }

    const existingListening = history.find(
      listening => String(listening.id) === String(oldTrack.id)
    );

    if (!existingListening) {
      history.push({
        id: oldTrack.id ?? createListeningId(),
        trackId: catalogTrack.id,
        date: oldTrack.date || new Date().toISOString().slice(0, 10),
        listenedAt: oldTrack.listenedAt || null
      });
    }
  });

  saveCatalog(catalog);
  saveHistory(history);
}

// Добавляем песню и одно прослушивание.
export function addTrack(track) {
  const catalogTrack = addCatalogTrack(track);
  return addListening(catalogTrack.id, track.date);
}

// Старое удаление удаляет одно событие прослушивания.
export function deleteTrack(id) {
  deleteListening(id);
}
