
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const API_KEY = process.env.API_FOOTBALL_KEY;

  if (!API_KEY) {
    return res.status(500).json({
      error: "API anahtarı yapılandırılmamış."
    });
  }

  try {
    const type = req.query.type || "upcoming";
    const base = "https://v3.football.api-sports.io/fixtures";

    const params = new URLSearchParams();

    if (type === "live") {
      params.set("live", "all");
    } else {
      const today = new Date();
      const end = new Date(today);
      end.setDate(end.getDate() + 4);

      const formatDate = (date) =>
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "Europe/Istanbul",
          year: "numeric",
          month: "2-digit",
          day: "2-digit"
        }).format(date);

      params.set("from", formatDate(today));
      params.set("to", formatDate(end));
    }

    const response = await fetch(`${base}?${params.toString()}`, {
      headers: {
        "x-apisports-key": API_KEY
      }
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: "Maç servisi yanıt vermedi."
      });
    }

    if (data.errors && Object.keys(data.errors).length) {
      return res.status(502).json({
        error: "Maç verisi alınamadı."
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
