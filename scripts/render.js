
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

// Форматирование даты.
function formatDate(date) {
  if (!date) return 'Без даты';

  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Без даты';
  }

  return parsedDate.toLocaleDateString('ru-RU');
}

// Создание карточки песни или прослушивания.
function createTrackElement(track, options = {}) {
  const {
    showListenButton = false,
    showDeleteButton = true
  } = options;

  const article = document.createElement('article');
  article.classList.add('track-item');

  // Обложка.
  const coverContainer = document.createElement('div');
  coverContainer.classList.add('track-item__cover');

  const placeholder = document.createElement('div');
  placeholder.classList.add('track-item__placeholder');
  placeholder.textContent = '♫';

  if (track.cover) {
    const image = document.createElement('img');

    image.classList.add('track-item__image');
    image.src = track.cover;
    image.alt = `Обложка ${track.title}`;

    image.addEventListener('error', () => {
      image.style.display = 'none';
      placeholder.style.display = 'flex';
    });

    coverContainer.append(image);
    placeholder.style.display = 'none';
  }

  coverContainer.append(placeholder);

  // Название, исполнитель и жанр.
  const info = document.createElement('div');
  info.classList.add('track-item__info');

  const title = document.createElement('h3');
  title.textContent = track.title || 'Без названия';

  const artist = document.createElement('p');
  artist.textContent =
    `${track.artist || 'Неизвестный исполнитель'} · ${track.genre || 'Other'}`;

  info.append(title, artist);

  // Продолжительность и дополнительная информация.
  const details = document.createElement('div');
  details.classList.add('track-item__details');

  const duration = document.createElement('p');
  duration.textContent = `${Number(track.duration) || 0} мин`;

  const date = document.createElement('p');

  if (showListenButton) {
    date.textContent = `Прослушиваний: ${track.listenCount || 0}`;
  } else {
    date.textContent = formatDate(track.date);
  }

  details.append(duration, date);

  article.append(coverContainer, info, details);

  // Кнопка добавления прослушивания.
  if (showListenButton) {
    const listenButton = document.createElement('button');

    listenButton.classList.add('listen-button');
    listenButton.dataset.listenTrackId = String(track.id);
    listenButton.textContent = '+ Прослушано';

    listenButton.setAttribute(
      'aria-label',
      `Добавить прослушивание: ${track.title}`
    );

    article.append(listenButton);
  }

  // Удаление записи истории.
  if (showDeleteButton) {
    const deleteButton = document.createElement('button');

    deleteButton.classList.add('delete-button');
    deleteButton.dataset.deleteId = String(track.id);
    deleteButton.setAttribute(
      'aria-label',
      `Удалить прослушивание: ${track.title}`
    );
    deleteButton.title = 'Удалить прослушивание';
    deleteButton.textContent = '×';

    article.append(deleteButton);
  }

  return article;
}

// Отображение списка.
export function renderTracks(tracks, container, options = {}) {
  container.innerHTML = '';

  if (tracks.length === 0) {
    container.innerHTML =
      `<p class="empty-message">${escapeHTML(
        options.emptyMessage || 'Здесь пока нет прослушиваний.'
      )}</p>`;

    return;
  }

  tracks.forEach(track => {
    container.append(createTrackElement(track, options));
  });
}

// Последние прослушивания.
export function renderRecentTracks(tracks, container) {
  const recentTracks = [...tracks]
    .sort((a, b) => {
      const dateA = a.listenedAt || a.date || '';
      const dateB = b.listenedAt || b.date || '';

      return dateB.localeCompare(dateA);
    })
    .slice(0, 4);

  renderTracks(recentTracks, container);
}

