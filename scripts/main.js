
import {
  searchMusic,
  addMissingArtwork
} from './music-api.js';

import {
  getTracks,
  getCatalog,
  addCatalogTrack,
  addListening,
  deleteTrack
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
// ДАТА
// --------------------------------------------------

function getTodayDate() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}


// --------------------------------------------------
// ЗАГРУЗКА ДАННЫХ ИЗ SQLITE
// --------------------------------------------------

async function refreshData() {
  const [catalogData, historyData] = await Promise.all([
    getCatalog(),
    getTracks()
  ]);

  catalog = catalogData;
  tracks = historyData;
}


// --------------------------------------------------
// ОБНОВЛЕНИЕ ГЛАВНОЙ СТРАНИЦЫ
// --------------------------------------------------

function updateDashboard() {
  totalListensElement.textContent = getTotalListens(tracks);

  totalTimeElement.textContent =
    `${getTotalTime(tracks).toFixed(1)} мин`;

  totalArtistsElement.textContent =
    getUniqueArtistsCount(tracks);

  favoriteGenreElement.textContent =
    getFavoriteGenre(tracks);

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
      listenCount: listens.length
    };
  });

  renderTracks(catalogWithDates, allTracksContainer, {
    showListenButton: true,
    showDeleteButton: false,
    emptyMessage: 'В коллекции пока нет песен.'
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

async function renderApp() {
  try {
    await refreshData();

    updateDashboard();
    updateGenreFilter();
    updateMusicList();
    updateHistory();
    updateAnalytics();

  } catch (error) {
    console.error('Ошибка обновления приложения:', error);

    alert(
      'Не удалось загрузить данные. Проверь, запущен ли сервер.'
    );
  }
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

trackForm.addEventListener('submit', async event => {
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

  const submitButton = trackForm.querySelector(
    '[type="submit"]'
  );

  if (submitButton) submitButton.disabled = true;

  try {
    const catalogTrack = await addCatalogTrack(newTrack);

    await addListening(catalogTrack.id, newTrack.date);

    await renderApp();

    trackForm.reset();

    document.querySelector('#track-date').value = getTodayDate();

    dialog.close();

  } catch (error) {
    console.error('Ошибка добавления песни:', error);

    alert('Не удалось добавить песню. Попробуй ещё раз.');

  } finally {
    if (submitButton) submitButton.disabled = false;
  }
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
        item.appleId &&
        String(item.appleId) === String(track.appleId)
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


// Поиск через Apple API.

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
      'Не удалось выполнить поиск. Попробуй ещё раз.';

  } finally {
    musicSearchButton.disabled = false;
    musicSearchButton.textContent = 'Найти';
  }
});


// --------------------------------------------------
// ДОБАВЛЕНИЕ ПЕСЕН ИЗ ПОИСКА APPLE
// --------------------------------------------------

musicSearchResults.addEventListener('click', async event => {
  const addButton = event.target.closest('[data-search-add]');
  const listenButton = event.target.closest('[data-search-listen]');

  if (!addButton && !listenButton) return;

  const button = addButton || listenButton;

  const index = Number(
    button.dataset.searchAdd ?? button.dataset.searchListen
  );

  const track = searchResults[index];

  if (!track) return;

  button.disabled = true;

  try {
    const catalogTrack = await addCatalogTrack(track);

    if (listenButton) {
      await addListening(catalogTrack.id);

      musicSearchStatus.textContent =
        `Прослушивание «${track.title}» записано в историю.`;

    } else {
      musicSearchStatus.textContent =
        `«${track.title}» добавлена в твою коллекцию.`;
    }

    await renderApp();

    renderSearchResults(searchResults);

  } catch (error) {
    console.error('Ошибка добавления песни:', error);

    alert('Не удалось сохранить песню. Попробуй ещё раз.');

    button.disabled = false;
  }
});


// --------------------------------------------------
// ДОБАВЛЕНИЕ ПРОСЛУШИВАНИЯ ИЗ МОЕЙ МУЗЫКИ
// --------------------------------------------------

allTracksContainer.addEventListener('click', async event => {
  const listenButton = event.target.closest('[data-listen-track-id]');

  if (!listenButton) return;

  const trackId = listenButton.dataset.listenTrackId;

  listenButton.disabled = true;
  listenButton.textContent = 'Сохраняем...';

  try {
    await addListening(trackId, getTodayDate());

    await renderApp();

  } catch (error) {
    console.error('Ошибка добавления прослушивания:', error);

    alert('Не удалось добавить прослушивание.');

    listenButton.disabled = false;
    listenButton.textContent = '+ Прослушано';
  }
});


// --------------------------------------------------
// УДАЛЕНИЕ ПРОСЛУШИВАНИЙ
// --------------------------------------------------

document.addEventListener('click', async event => {
  const deleteButton = event.target.closest('[data-delete-id]');

  if (!deleteButton) return;

  const listeningId = deleteButton.dataset.deleteId;

  deleteButton.disabled = true;

  try {
    await deleteTrack(listeningId);

    await renderApp();

  } catch (error) {
    console.error('Ошибка удаления прослушивания:', error);

    alert('Не удалось удалить запись истории.');

    deleteButton.disabled = false;
  }
});


// --------------------------------------------------
// ПЕРВЫЙ ЗАПУСК
// --------------------------------------------------

document.querySelector('#track-date').value = getTodayDate();

async function initializeApp() {
  try {
    await refreshData();

    // Ищем отсутствующие обложки через Apple.
    catalog = await addMissingArtwork(catalog);

    updateDashboard();
    updateGenreFilter();
    updateMusicList();
    updateHistory();
    updateAnalytics();

    console.log('Born Listener успешно загружен из SQLite!');

  } catch (error) {
    console.error('Ошибка запуска Born Listener:', error);

    alert(
      'Не удалось загрузить данные. Проверь, запущен ли сервер.'
    );
  }
}

initializeApp();
