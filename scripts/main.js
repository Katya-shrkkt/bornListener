
import {
  searchMusic,
  addMissingArtwork
} from './music-api.js';

import {
  getTracks,
  getCatalog,
  addCatalogTrack,
  addListening,
  deleteTrack,
  saveTracks
} from './storage.js';

import {
  renderTracks,
  renderRecentTracks
} from './render.js';

import {
  getTotalListens,
  getTotalTime,
  getUniqueArtistsCount,
  getFavoriteGenre,
  getTopArtists,
  getGenreStats,
  getPopularTracks
} from './statistics.js';


// --------------------------------------------------
// ЭЛЕМЕНТЫ HTML
// --------------------------------------------------

const navigationItems = document.querySelectorAll(
  '.navigation__item[data-page]'
);

const pages = document.querySelectorAll('.page');

const totalListensElement = document.querySelector('#total-listens');
const totalTimeElement = document.querySelector('#total-time');
const totalArtistsElement = document.querySelector('#total-artists');
const favoriteGenreElement = document.querySelector('#favorite-genre');

const recentTracksContainer = document.querySelector('#recent-tracks');
const topArtistsContainer = document.querySelector('#top-artists');

const allTracksContainer = document.querySelector('#all-tracks');
const historyContainer = document.querySelector('#history-list');

const searchInput = document.querySelector('#search-track');
const genreFilter = document.querySelector('#genre-filter');

const genreChart = document.querySelector('#genre-chart');
const artistChart = document.querySelector('#artist-chart');
const popularTracksContainer = document.querySelector('#popular-tracks');

const dialog = document.querySelector('#track-dialog');
const addTrackButton = document.querySelector('#add-track-button');
const closeDialogButton = document.querySelector('#close-dialog');
const trackForm = document.querySelector('#track-form');

// Поиск музыки через Apple.
const musicSearchForm = document.querySelector('#music-search-form');
const musicSearchInput = document.querySelector('#music-search-input');
const musicSearchResults = document.querySelector('#music-search-results');
const musicSearchStatus = document.querySelector('#music-search-status');
const musicSearchButton = document.querySelector('#music-search-button');


// --------------------------------------------------
// ДАННЫЕ
// --------------------------------------------------

let tracks = [];
let catalog = [];
let searchResults = [];


// --------------------------------------------------
// ЗАЩИТА ТЕКСТА
// --------------------------------------------------

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };

    return entities[character];
  });
}


// --------------------------------------------------
// ОБНОВЛЕНИЕ ГЛАВНОЙ СТРАНИЦЫ
// --------------------------------------------------

function updateDashboard() {
  totalListensElement.textContent = getTotalListens(tracks);
  totalTimeElement.textContent = `${getTotalTime(tracks).toFixed(1)} мин`;
  totalArtistsElement.textContent = getUniqueArtistsCount(tracks);
  favoriteGenreElement.textContent = getFavoriteGenre(tracks);

  renderRecentTracks(tracks, recentTracksContainer);

  const topArtists = getTopArtists(tracks);

  if (topArtists.length === 0) {
    topArtistsContainer.innerHTML =
      '<p class="empty-message">Пока нет данных.</p>';
    return;
  }

  topArtistsContainer.innerHTML = topArtists.map((item, index) => `
    <div class="artist-card">
      <span>${index + 1}</span>
      <div>
        <h3>${escapeHTML(item.artist)}</h3>
        <p>${item.count} прослушиваний</p>
      </div>
    </div>
  `).join('');
}


// --------------------------------------------------
// ФИЛЬТР ЖАНРОВ
// --------------------------------------------------

function updateGenreFilter() {
  const selectedGenre = genreFilter.value;

  const genres = [...new Set(
    catalog.map(track => track.genre || 'Other')
  )].sort();

  genreFilter.innerHTML = `
    <option value="all">Все жанры</option>
    ${genres.map(genre => `
      <option value="${escapeHTML(genre)}">
        ${escapeHTML(genre)}
      </option>
    `).join('')}
  `;

  if (genres.includes(selectedGenre)) {
    genreFilter.value = selectedGenre;
  } else {
    genreFilter.value = 'all';
  }
}


// --------------------------------------------------
// МОЯ МУЗЫКА
// --------------------------------------------------

function updateMusicList() {
  const searchValue = searchInput.value.toLowerCase().trim();
  const selectedGenre = genreFilter.value;

  const filteredTracks = catalog.filter(track => {
    const matchesSearch =
      track.title.toLowerCase().includes(searchValue) ||
      track.artist.toLowerCase().includes(searchValue);

    const matchesGenre =
      selectedGenre === 'all' ||
      track.genre === selectedGenre;

    return matchesSearch && matchesGenre;
  });

  // В каталоге отображаем сами песни.
  // Дату берём из последнего прослушивания, если оно есть.
  const catalogWithDates = filteredTracks.map(track => {
    const listens = tracks
      .filter(item => String(item.trackId) === String(track.id))
      .sort((a, b) => {
        return (b.listenedAt || b.date || '')
          .localeCompare(a.listenedAt || a.date || '');
      });

    return {
      ...track,
      date: listens[0]?.date || '',
      id: track.id,
      listenCount: listens.length
    };
  });

  renderTracks(catalogWithDates, allTracksContainer);

  // Скрываем кнопку удаления прослушивания в каталоге.
  allTracksContainer
    .querySelectorAll('[data-delete-id]')
    .forEach(button => {
      button.remove();
    });
}


// --------------------------------------------------
// ИСТОРИЯ ПРОСЛУШИВАНИЙ
// --------------------------------------------------

function updateHistory() {
  const sortedTracks = [...tracks].sort((a, b) => {
    return (b.listenedAt || b.date || '')
      .localeCompare(a.listenedAt || a.date || '');
  });

  renderTracks(sortedTracks, historyContainer);
}


// --------------------------------------------------
// ГРАФИКИ
// --------------------------------------------------

function createChartRows(items, nameKey, container) {
  if (items.length === 0) {
    container.innerHTML =
      '<p class="empty-message">Пока нет данных.</p>';
    return;
  }

  const maxCount = Math.max(...items.map(item => item.count));

  container.innerHTML = items.map(item => {
    const percentage = Math.round(
      (item.count / maxCount) * 100
    );

    return `
      <div class="chart-row">
        <div class="chart-row__header">
          <span>${escapeHTML(item[nameKey])}</span>
          <span>${item.count}</span>
        </div>

        <div class="chart-bar">
          <div
            class="chart-bar__fill"
            style="width: ${percentage}%"
          ></div>
        </div>
      </div>
    `;
  }).join('');
}


// --------------------------------------------------
// АНАЛИТИКА
// --------------------------------------------------

function updateAnalytics() {
  const genreStats = getGenreStats(tracks);
  const artistStats = getTopArtists(tracks, 5);
  const popularTracks = getPopularTracks(tracks, 5);

  createChartRows(genreStats, 'genre', genreChart);
  createChartRows(artistStats, 'artist', artistChart);

  if (popularTracks.length === 0) {
    popularTracksContainer.innerHTML =
      '<p class="empty-message">Пока нет данных.</p>';
    return;
  }

  popularTracksContainer.innerHTML = popularTracks.map(track => `
    <div class="chart-row">
      <div class="chart-row__header">
        <span>
          ${escapeHTML(track.title)} — ${escapeHTML(track.artist)}
        </span>
        <span>${track.count}</span>
      </div>
    </div>
  `).join('');
}


// --------------------------------------------------
// ОБНОВЛЕНИЕ ПРИЛОЖЕНИЯ
// --------------------------------------------------

function refreshData() {
  catalog = getCatalog();
  tracks = getTracks();
}

function renderApp() {
  refreshData();

  updateDashboard();
  updateGenreFilter();
  updateMusicList();
  updateHistory();
  updateAnalytics();
}


// --------------------------------------------------
// ПЕРЕКЛЮЧЕНИЕ СТРАНИЦ
// --------------------------------------------------

function showPage(pageId) {
  pages.forEach(page => {
    page.classList.toggle('page--active', page.id === pageId);
  });

  navigationItems.forEach(item => {
    item.classList.toggle(
      'navigation__item--active',
      item.dataset.page === pageId
    );
  });
}

navigationItems.forEach(item => {
  item.addEventListener('click', () => {
    showPage(item.dataset.page);
  });
});

document.querySelectorAll('[data-go]').forEach(button => {
  button.addEventListener('click', () => {
    showPage(button.dataset.go);
  });
});


// --------------------------------------------------
// РУЧНОЕ ДОБАВЛЕНИЕ ПЕСНИ
// --------------------------------------------------

addTrackButton.addEventListener('click', () => {
  dialog.showModal();
});

closeDialogButton.addEventListener('click', () => {
  dialog.close();
});

trackForm.addEventListener('submit', event => {
  event.preventDefault();

  const formData = new FormData(trackForm);

  const newTrack = {
    title: formData.get('title').trim(),
    artist: formData.get('artist').trim(),
    genre: formData.get('genre'),
    duration: Number(formData.get('duration')),
    date: formData.get('date'),
    cover: formData.get('cover').trim()
  };

  if (
    !newTrack.title ||
    !newTrack.artist ||
    !newTrack.genre ||
    !newTrack.date ||
    !Number.isFinite(newTrack.duration) ||
    newTrack.duration <= 0
  ) {
    return;
  }

  const catalogTrack = addCatalogTrack(newTrack);
  addListening(catalogTrack.id, newTrack.date);

  renderApp();

  trackForm.reset();
  document.querySelector('#track-date').value = getTodayDate();
  dialog.close();
});


// --------------------------------------------------
// ПОИСК И ФИЛЬТРАЦИЯ СВОЕЙ КОЛЛЕКЦИИ
// --------------------------------------------------

searchInput.addEventListener('input', updateMusicList);
genreFilter.addEventListener('change', updateMusicList);


// --------------------------------------------------
// ПОИСК МУЗЫКИ ЧЕРЕЗ APPLE
// --------------------------------------------------

function renderSearchResults(results) {
  if (results.length === 0) {
    musicSearchResults.innerHTML =
      '<p class="empty-message">Ничего не найдено. Попробуй другой запрос.</p>';
    return;
  }

  musicSearchResults.innerHTML = results.map((track, index) => {
    const alreadyAdded = catalog.some(item => {
      return (
        item.appleId && String(item.appleId) === String(track.appleId)
      ) || (
        item.title.toLowerCase() === track.title.toLowerCase() &&
        item.artist.toLowerCase() === track.artist.toLowerCase()
      );
    });

    return `
      <article class="search-track-card">
        <div class="search-track-card__cover">
          ${track.cover
            ? `<img src="${escapeHTML(track.cover)}" alt="Обложка ${escapeHTML(track.title)}">`
            : '<span>♫</span>'
          }
        </div>

        <div class="search-track-card__info">
          <h3>${escapeHTML(track.title)}</h3>
          <p>${escapeHTML(track.artist)}</p>
          <p>${escapeHTML(track.album || 'Альбом не указан')}</p>
          <p>${escapeHTML(track.genre)}</p>
        </div>

        <div class="search-track-card__actions">
          <button
            class="search-add-button"
            data-search-add="${index}"
            ${alreadyAdded ? 'disabled' : ''}
          >
            ${alreadyAdded ? 'В коллекции' : 'Добавить'}
          </button>

          <button
            class="search-listen-button"
            data-search-listen="${index}"
          >
            Слушала
          </button>
        </div>
      </article>
    `;
  }).join('');
}

musicSearchForm.addEventListener('submit', async event => {
  event.preventDefault();

  const query = musicSearchInput.value.trim();

  if (!query) return;

  musicSearchButton.disabled = true;
  musicSearchButton.textContent = 'Ищем...';

  musicSearchStatus.textContent = 'Ищем песни в Apple...';
  musicSearchResults.innerHTML = '';

  try {
    searchResults = await searchMusic(query);

    renderSearchResults(searchResults);

    musicSearchStatus.textContent =
      `Найдено результатов: ${searchResults.length}`;

  } catch (error) {
    console.error('Ошибка поиска музыки:', error);

    musicSearchStatus.textContent =
      'Не удалось выполнить поиск. Проверь подключение к интернету и попробуй ещё раз.';
  } finally {
    musicSearchButton.disabled = false;
    musicSearchButton.textContent = 'Найти';
  }
});


// Добавление найденной песни в каталог.
musicSearchResults.addEventListener('click', event => {
  const addButton = event.target.closest('[data-search-add]');
  const listenButton = event.target.closest('[data-search-listen]');

  if (addButton) {
    const index = Number(addButton.dataset.searchAdd);
    const track = searchResults[index];

    if (!track) return;

    addCatalogTrack(track);

    renderApp();
    renderSearchResults(searchResults);

    musicSearchStatus.textContent =
      `«${track.title}» добавлена в твою коллекцию.`;
  }

  if (listenButton) {
    const index = Number(listenButton.dataset.searchListen);
    const track = searchResults[index];

    if (!track) return;

    const catalogTrack = addCatalogTrack(track);

    addListening(catalogTrack.id);

    renderApp();
    renderSearchResults(searchResults);

    musicSearchStatus.textContent =
      `Прослушивание «${track.title}» записано в историю.`;
  }
});


// --------------------------------------------------
// УДАЛЕНИЕ ПРОСЛУШИВАНИЙ
// --------------------------------------------------

document.addEventListener('click', event => {
  const deleteButton = event.target.closest('[data-delete-id]');

  if (!deleteButton) return;

  const trackId = deleteButton.dataset.deleteId;

  deleteTrack(trackId);

  renderApp();
});


// --------------------------------------------------
// ДАТА
// --------------------------------------------------

function getTodayDate() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

document.querySelector('#track-date').value = getTodayDate();


// --------------------------------------------------
// ПЕРВЫЙ ЗАПУСК
// --------------------------------------------------

async function initializeApp() {
  try {
    // Если новое хранилище пустое, загружаем демоданные.
    catalog = getCatalog();
    tracks = getTracks();

    if (catalog.length === 0 && tracks.length === 0) {
      const response = await fetch('./data/tracks.json');

      if (!response.ok) {
        throw new Error('Не удалось загрузить tracks.json');
      }

      const demoTracks = await response.json();

      saveTracks(demoTracks);

      catalog = getCatalog();
      tracks = getTracks();
    }

    // Ищем обложки для записей истории.
    const updatedTracks = await addMissingArtwork(tracks);

    // Обновляем обложки в каталоге.
    updatedTracks.forEach(updatedTrack => {
      const catalogTrack = catalog.find(
        item => String(item.id) === String(updatedTrack.trackId)
      );

      if (catalogTrack) {
        catalogTrack.cover = updatedTrack.cover;
        catalogTrack.album = updatedTrack.album;
      }
    });

    // Сохраняем обновлённый каталог.
    const { saveCatalog } = await import('./storage.js');
    saveCatalog(catalog);

    renderApp();

  } catch (error) {
    console.error('Ошибка запуска SoundScope:', error);

    alert(
      'Не удалось загрузить музыкальные данные. Проверь JSON и подключение к интернету.'
    );
  }
}

initializeApp();
