const SUPABASE_URL = "https://zzlznefibfjtctwovexi.supabase.co";
const SUPABASE_KEY = "sb_publishable_a_LrKMKtIpJmQZkwdPMjqQ_tGeR_wd8";

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) return res.status(500).json({ error: "Sunucu yapılandırması eksik." });
    const username = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!username || !password) return res.status(400).json({ error: "Kullanıcı adı ve şifre gerekli." });
    const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
    const url = new URL(`${SUPABASE_URL}/rest/v1/profiles`);
    url.searchParams.set("username", `eq.${username}`);
    url.searchParams.set("select", "id,active");
    url.searchParams.set("limit", "1");
    const profileResponse = await fetch(url, { headers });
    const profiles = await profileResponse.json();
    if (!profileResponse.ok) throw new Error("Profil bilgisi alınamadı.");
    const profile = profiles[0];
    if (!profile || profile.active === false) return res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı ya da hesap pasif." });
    const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(profile.id)}`, { headers });
    const authUser = await userResponse.json();
    if (!userResponse.ok || !authUser.email) throw new Error("Hesap bilgisi alınamadı.");
    const loginResponse = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: authUser.email, password })
    });
    const session = await loginResponse.json();
    if (!loginResponse.ok) return res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı." });
    return res.status(200).json({ success: true, session });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Giriş yapılamadı." });
  }
};
