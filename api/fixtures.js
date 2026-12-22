```javascript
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

  if (type !== "live" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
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
      `https://v3.football.api-sports.io/fixtures?${params.toString()}`,
      {
        headers: {
          "x-apisports-key": key
        }
      }
    );

    const data = await response.json();

    if (!response.ok || (data.errors && Object.keys(data.errors).length > 0)) {
      return res.status(200).json({
        success: false,
        type,
        date: type === "live" ? null : date,
        total: 0,
        matches: [],
        error: "Maç verisi şu anda alınamıyor."
      });
    }

    res.setHeader(
      "Cache-Control",
      type === "live"
        ? "s-maxage=60, stale-while-revalidate=120"
        : "s-maxage=600, stale-while-revalidate=600"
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
      success: false,
      error: "Sunucu bağlantı hatası.",
      matches: []
    });
  }
}
```
