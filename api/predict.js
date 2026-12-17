
export default async function handler(req, res) {
  try {
    const apiKey = process.env.LYNXMETRICS_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "API Key belum dikonfigurasi"
      });
    }

    const response = await fetch(
      "https://api.lynxmetrics.com/v1/spaceman/results",
      {
        headers: {
          "x-api-key": apiKey,
          "Accept": "application/json"
        }
      }
    );

    if (!response.ok) {
      return res.status(response.status).json({
        error: "Gagal mengambil data dari sumber API"
      });
    }

    const result = await response.json();

    const records = Array.isArray(result.data)
      ? result.data
      : [];

    const values = records
      .map(item => Number(item.multiplier))
      .filter(value => Number.isFinite(value) && value > 0);

    if (values.length === 0) {
      return res.status(502).json({
        error: "Tidak ada data multiplier valid"
      });
    }

    const sorted = [...values].sort((a, b) => a - b);

    const mean =
      values.reduce((sum, value) => sum + value, 0) /
      values.length;

    const median = sorted.length % 2
      ? sorted[Math.floor(sorted.length / 2)]
      : (
          sorted[sorted.length / 2 - 1] +
          sorted[sorted.length / 2]
        ) / 2;

    const below2 = values.filter(v => v < 2).length;
    const between2and5 = values.filter(
      v => v >= 2 && v <= 5
    ).length;
    const above5 = values.filter(v => v > 5).length;

    const percent = count =>
      Number((count / values.length * 100).toFixed(2));

    return res.status(200).json({
      estimate: Number(median.toFixed(2)),
      samples: values.length,
      method: "Historical median",
      average: Number(mean.toFixed(2)),
      median: Number(median.toFixed(2)),
      distribution: {
        below2: percent(below2),
        between2and5: percent(between2and5),
        above5: percent(above5)
      },
      updatedAt: new Date().toISOString()
    });

  } catch (error) {
    return res.status(500).json({
      error: "Terjadi kesalahan server"
    });
  }
}
