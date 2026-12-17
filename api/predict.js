
module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.LYNXMETRICS_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "API Key belum dipasang di Vercel"
    });
  }

  try {
    const rounds = [];
    let before = null;

    // Ambil maksimal 500 hasil
    for (let page = 0; page < 2; page++) {
      const url = new URL(
        "https://api.lynxmetrics.com/v1/spaceman/results"
      );

      url.searchParams.set("limit", "250");

      if (before) {
        url.searchParams.set("before", before);
      }

      const response = await fetch(url, {
        headers: {
          "x-api-key": apiKey
        }
      });

      if (!response.ok) {
        throw new Error("LynxMetrics HTTP " + response.status);
      }

      const result = await response.json();

      if (!Array.isArray(result.data)) break;

      rounds.push(...result.data);
      before = result.nextCursor;

      if (!before || rounds.length >= 500) break;
    }

    const values = rounds
      .map(r => Number(r.data?.multiplier))
      .filter(n => Number.isFinite(n) && n >= 1);

    if (values.length === 0) {
      throw new Error("Belum ada data multiplier");
    }

    // Median dari hasil historis
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);

    const median = sorted.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;

    return res.status(200).json({
      estimate: Number(median.toFixed(2)),
      samples: values.length,
      method: "Historical median",
      updatedAt: new Date().toISOString()
    });

  } catch (error) {
    return res.status(500).json({
      error: error.message
    });
  }
};
