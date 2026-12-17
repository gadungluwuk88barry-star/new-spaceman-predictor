
export default async function handler(req, res) {
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate"
  );

  try {
    const apiKey = process.env.LYNXMETRICS_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "API Key belum dikonfigurasi"
      });
    }

    const response = await fetch(
      "https://api.lynxmetrics.com/v1/spaceman/results?limit=250",
      {
        cache: "no-store",
        headers: {
          "x-api-key": apiKey,
          "Accept": "application/json",
          "Cache-Control": "no-cache"
        }
      }
    );

    if (!response.ok) {
      return res.status(response.status).json({
        error: "Gagal mengambil data API",
        status: response.status
      });
    }

    const result = await response.json();

    const records = Array.isArray(result.data)
      ? result.data
      : [];

    const values = records
      .map(item => Number(item.data?.multiplier))
      .filter(v => Number.isFinite(v) && v > 0);

    if (!values.length) {
      return res.status(502).json({
        error: "Data multiplier belum tersedia",
        recordsReceived: records.length
      });
    }

    const sorted = [...values].sort((a, b) => a - b);

    const average =
      values.reduce((a, b) => a + b, 0) / values.length;

    const middle = Math.floor(values.length / 2);

    const median = values.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;

    const percent = condition =>
      Number((
        values.filter(condition).length /
        values.length * 100
      ).toFixed(2));

    return res.status(200).json({
      estimate: Number(median.toFixed(2)),
      samples: values.length,
      recordsReceived: records.length,
      method: "Historical median",
      average: Number(average.toFixed(2)),
      median: Number(median.toFixed(2)),
      distribution: {
        below2: percent(v => v < 2),
        between2and5: percent(v => v >= 2 && v <= 5),
        above5: percent(v => v > 5)
      },
      updatedAt: new Date().toISOString()
    });

  } catch (error) {
    return res.status(500).json({
      error: "Terjadi kesalahan server",
      details: error.message
    });
  }
}
