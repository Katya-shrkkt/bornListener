
const ITUNES_API = 'https://itunes.apple.com/search';

// Поиск музыки через Apple
async function searchMusic(req, res) {
  try {
    const query = req.query.term;

    if (!query || !query.trim()) {
      return res.status(400).json({
        error: 'Укажи название песни или исполнителя'
      });
    }

    const params = new URLSearchParams({
      term: query.trim(),
      entity: 'song',
      limit: '20',
      country: 'US'
    });

    const response = await fetch(
      `${ITUNES_API}?${params.toString()}`
    );

    if (!response.ok) {
      return res.status(502).json({
        error: 'Apple API временно недоступен'
      });
    }

    const data = await response.json();

    res.json({
      resultCount: data.resultCount,
      results: data.results
    });

  } catch (error) {
    console.error('Apple API error:', error);

    res.status(500).json({
      error: 'Не удалось выполнить поиск музыки'
    });
  }
}

module.exports = {
  searchMusic
};
