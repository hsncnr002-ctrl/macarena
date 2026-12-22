```javascript
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Geçersiz istek."
    });
  }

  const key = process.env.API_FOOTBALL_KEY;

  if (!key) {
    return res.status(500).json({
      success: false,
      error: "API anahtarı bulunamadı."
    });
  }

  const type = req.query.type || "upcoming";

  const date = req.query.date ||
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());

  if (type !== "live" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({
      success: false,
      error: "Geçersiz tarih."
    });
  }

  try {
    const params = new URLSearchParams();

    if (type === "live") {
      params.set("live", "all");
    } else {
      params.set("date", date);
    }

    const url =
      "https://v3.football.api-sports.io/fixtures?" +
      params.toString();

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "x-apisports-key": key
      }
    });

    const data = await response.json();

    if (!response.ok || (data.errors && Object.keys(data.errors).length > 0)) {
      return res.status(502).json({
        success: false,
        error: "API bağlantı hatası.",
        matches: []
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
      type: type,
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
