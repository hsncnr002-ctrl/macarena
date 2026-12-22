const SUPABASE_URL = "https://zzlznefibfjtctwovexi.supabase.co";
const SUPABASE_KEY = "sb_publishable_a_LrKMKtIpJmQZkwdPMjqQ_tGeR_wd8";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) {
      return res.status(500).json({ error: "Sunucu yapılandırması eksik." });
    }

    const username = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!username || !password) {
      return res.status(400).json({ error: "Kullanıcı adı ve şifre gerekli." });
    }

    const headers = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`
    };

    let foundUser = null;

    for (let page = 1; page <= 20; page++) {
      const response = await fetch(
        `${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=100`,
        { headers }
      );

      if (!response.ok) {
        throw new Error("Kullanıcı bilgileri alınamadı.");
      }

      const result = await response.json();
      const users = result.users || [];

      foundUser = users.find(user =>
        String(user.user_metadata?.username || "").toLowerCase() === username
      );

      if (foundUser || users.length < 100) break;
    }

    if (!foundUser) {
      return res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı." });
    }

    const profileResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${foundUser.id}&select=active`,
      { headers }
    );

    const profiles = await profileResponse.json();

    if (!profileResponse.ok || !profiles.length || profiles[0].active === false) {
      return res.status(403).json({ error: "Bu hesap devre dışı bırakılmış." });
    }

    const loginResponse = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: foundUser.email,
          password
        })
      }
    );

    const session = await loginResponse.json();

    if (!loginResponse.ok) {
      return res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı." });
    }

    return res.status(200).json({ success: true, session });

  } catch (error) {
    return res.status(500).json({ error: error.message || "Giriş yapılamadı." });
  }
};
