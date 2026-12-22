
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const key = process.env.API_FOOTBALL_KEY;

  if (!key) {
    return res.status(500).json({ error: "API anahtarı bulunamadı." });
  }

  try {
    const type = req.query.type || "upcoming";
    const params = new URLSearchParams();

    if (type === "live") {
      params.set("live", "all");
    } else {
      params.set("next", "100");
    }

    const response = await fetch(
      `https://v3.football.api-sports.io/fixtures?${params.toString()}`,
      { headers: { "x-apisports-key": key } }
    );

    const data = await response.json();

    if (!response.ok || (data.errors && Object.keys(data.errors).length)) {
      return res.status(502).json({
        error: "API bağlantı hatası",
        http_status: response.status,
        api_errors: data.errors || {},
        message: data.message || null
      });
    }

    res.setHeader(
      "Cache-Control",
      type === "live"
        ? "s-maxage=30, stale-while-revalidate=30"
        : "s-maxage=600, stale-while-revalidate=300"
    );

    return res.status(200).json({
      success: true,
      matches: data.response || []
    });

  } catch (error) {
    return res.status(500).json({
      error: "Sunucu bağlantı hatası."
    });
  }
}
