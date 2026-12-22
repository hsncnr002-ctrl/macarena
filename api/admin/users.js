const SUPABASE_URL = "https://zzlznefibfjtctwovexi.supabase.co";
function send(res, status, data) { return res.status(status).json(data); }
module.exports = async (req, res) => {
  if (!["GET", "POST"].includes(req.method)) return send(res, 405, { error: "Method not allowed" });
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return send(res, 500, { error: "Sunucu anahtarı bulunamadı." });
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return send(res, 401, { error: "Giriş gerekli." });
    const au = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } });
    if (!au.ok) return send(res, 401, { error: "Oturum geçersiz." });
    const authUser = await au.json();
    const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    const check = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}&select=role`, { headers });
    const admins = await check.json();
    if (!check.ok || !admins[0] || admins[0].role !== "admin") return send(res, 403, { error: "Yönetici yetkisi gerekli." });
    if (req.method === "GET") {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id,username,balance,role,active,created_at&order=created_at.desc`, { headers });
      const users = await r.json();
      if (!r.ok) return send(res, 500, { error: users.message || "Kullanıcılar alınamadı." });
      return send(res, 200, { success: true, users });
    }
    const body = req.body || {};
    if (body.action === "create") {
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");
      const balance = Number(body.balance ?? 1000);
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return send(res, 400, { error: "Kullanıcı adı 3-20 karakter olmalı; harf, rakam ve _ kullanılabilir." });
      if (password.length < 6 || !Number.isSafeInteger(balance) || balance < 0 || balance > 100000000) return send(res, 400, { error: "Şifre en az 6 karakter olmalı ve bakiye geçerli olmalı." });
      const dup = await fetch(`${SUPABASE_URL}/rest/v1/profiles?username=eq.${encodeURIComponent(username)}&select=id&limit=1`, { headers });
      const dupRows = await dup.json();
      if (!dup.ok) return send(res, 500, { error: "Kullanıcı adı kontrol edilemedi." });
      if (dupRows.length) return send(res, 409, { error: "Bu kullanıcı adı zaten kullanılıyor." });
      const cr = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, { method: "POST", headers, body: JSON.stringify({ email: `${username}@users.macarena.invalid`, password, email_confirm: true, user_metadata: { username } }) });
      const created = await cr.json();
      if (!cr.ok) return send(res, 400, { error: created.msg || created.message || "Hesap oluşturulamadı." });
      const user = created.user || created;
      const pr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?on_conflict=id`, { method: "POST", headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ id: user.id, username, balance, role: "user", active: true }) });
      if (!pr.ok) { await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, { method: "DELETE", headers }); throw new Error("Profil oluşturulamadı: " + await pr.text()); }
      return send(res, 200, { success: true, message: "Kullanıcı oluşturuldu.", username });
    }
    if (body.action === "update") {
      const id = String(body.id || ""), balance = Number(body.balance);
      if (!id || !Number.isSafeInteger(balance) || balance < 0 || balance > 100000000) return send(res, 400, { error: "Geçerli bir kullanıcı ve bakiye gir." });
      if (id === authUser.id) return send(res, 400, { error: "Kendi bakiyeni bu panelden değiştiremezsin." });
      const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", headers: { ...headers, Prefer: "return=minimal" }, body: JSON.stringify({ balance }) });
      if (!r.ok) return send(res, 500, { error: "Bakiye güncellenemedi." });
      return send(res, 200, { success: true, message: "Bakiye güncellendi." });
    }
    if (body.action === "status") {
      const id = String(body.id || ""), active = body.active;
      if (!id || typeof active !== "boolean" || id === authUser.id) return send(res, 400, { error: "Geçersiz hesap işlemi." });
      const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", headers: { ...headers, Prefer: "return=minimal" }, body: JSON.stringify({ active }) });
      if (!r.ok) return send(res, 500, { error: "Hesap durumu değiştirilemedi." });
      return send(res, 200, { success: true, message: "Hesap durumu güncellendi." });
    }
    return send(res, 400, { error: "Bilinmeyen işlem." });
  } catch (e) { return send(res, 500, { error: "Sunucu hatası: " + e.message }); }
};
