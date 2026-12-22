
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Geçersiz istek." });
  }

  const key = process.env.API_FOOTBALL_KEY;

  if (!key) {
    return res.status(500).json({ error: "API anahtarı bulunamadı." });
  }

  const type = req.query.type || "upcoming";

  function todayInTurkey() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
  }

  const date = req.query.date || todayInTurkey();

  if (
    type !== "live" &&
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return res.status(400).json({
      error: "Tarih YYYY-MM-DD biçiminde olmalı."
    });
  }

  try {
    const params = new URLSearchParams();

    if (type === "live") {
      params.set("live", "all");
    } else {
      params.set("date", date);
    }

    const response = await fetch(
      `https://v3.football.api-sports.io/fixtures?${params}`,
      {
        headers: {
          "x-apisports-key": key
        }
      }
    );

    const data = await response.json();

    if (!response.ok || (data.errors && Object.keys(data.errors).length)) {
      return res.status(502).json({
        error: "API bağlantı hatası.",
        http_status: response.status,
        api_errors: data.errors || {}
      });
    }

    res.setHeader(
      "Cache-Control",
      type === "live"
        ? "s-maxage=60, stale-while-revalidate=60"
        : "s-maxage=600, stale-while-revalidate=300"
    );

    return res.status(200).json({
      success: true,
      type,
      date: type === "live" ? null : date,
      total: (data.response || []).length,
      matches: data.response || []
    });

  } catch (error) {
    return res.status(500).json({
      error: "Sunucu bağlantı hatası."
    });
  }
}
