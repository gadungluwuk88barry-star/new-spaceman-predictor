
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");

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
        error: "Gagal mengambil data LynxMetrics",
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
        error: "Data multiplier belum tersedia"
      });
    }

    function analyze(list) {
      const sorted = [...list].sort((a, b) => a - b);

      const average =
        list.reduce((a, b) => a + b, 0) / list.length;

      const middle = Math.floor(sorted.length / 2);

      const median = sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2;

      const percent = condition =>
        Number((
          list.filter(condition).length /
          list.length * 100
        ).toFixed(2));

      return {
        samples: list.length,
        average: Number(average.toFixed(2)),
        median: Number(median.toFixed(2)),
        distribution: {
          below2: percent(v => v < 2),
          between2and5: percent(v => v >= 2 && v <= 5),
          above5: percent(v => v > 5)
        }
      };
    }

    const windows = {
      last10: analyze(values.slice(0, 10)),
      last25: analyze(values.slice(0, 25)),
      last50: analyze(values.slice(0, 50)),
      last250: analyze(values.slice(0, 250))
    };

    return res.status(200).json({
      status: "success",

      firstRecordMultiplier: values[0],

      estimate: windows.last250.median,

      samples: values.length,

      windows,

      recordStructure: {
        recordKeys: records[0]
          ? Object.keys(records[0])
          : [],
        dataKeys: records[0]?.data
          ? Object.keys(records[0].data)
          : []
      },
latestRound: records[0] ? {
  id: records[0].id,
  startedAt: records[0].startedAt,
  settledAt: records[0].settledAt,
  multiplier: Number(records[0].data?.multiplier)
} : null,

recentRounds: records.slice(0, 10).map(item => ({
  id: item.id,
  startedAt: item.startedAt,
  settledAt: item.settledAt,
  multiplier: Number(item.data?.multiplier)
})),
      updatedAt: new Date().toISOString()
    });

  } catch (error) {
    return res.status(500).json({
      error: "Terjadi kesalahan server",
      details: error.message
    });
  }
}
