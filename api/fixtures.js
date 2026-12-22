
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Sadece GET isteği kabul edilir."
    });
  }

  const key = process.env.API_FOOTBALL_KEY;

  if (!key) {
    return res.status(200).json({
      success: false,
      error: "API anahtarı bulunamadı.",
      matches: []
    });
  }

  try {
    const type = req.query.type === "live" ? "live" : "upcoming";
    const params = new URLSearchParams();

    if (type === "live") {
      params.set("live", "all");
    } else {
      const date = req.query.date || new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Istanbul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({
          success: false,
          error: "Tarih YYYY-MM-DD biçiminde olmalı.",
          matches: []
        });
      }

      params.set("date", date);
    }

    const apiUrl =
      "https://v3.football.api-sports.io/fixtures?" +
      params.toString();

    const response = await fetch(apiUrl, {
      method: "GET",
      headers: {
        "x-apisports-key": key
      }
    });

    const data = await response.json();

    if (!response.ok || (data.errors && Object.keys(data.errors).length > 0)) {
      const errorKeys = data.errors && typeof data.errors === "object"
        ? Object.keys(data.errors)
        : [];
      console.error("API-Football fixture error:", {
        status: response.status,
        errors: data.errors,
        message: data.message
      });
      return res.status(200).json({
        success: false,
        type,
        error: "Maç verisi şu anda alınamıyor.",
        diagnostic: {
          httpStatus: response.status,
          errorFields: errorKeys,
          message: typeof data.message === "string" ? data.message : null
        },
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
      type,
      date: type === "live" ? null : (req.query.date || null),
      total: Array.isArray(data.response) ? data.response.length : 0,
      matches: Array.isArray(data.response) ? data.response : []
    });

  } catch (error) {
    return res.status(200).json({
      success: false,
      error: "Maç verisi alınırken bağlantı hatası oluştu.",
      matches: []
    });
  }
}
