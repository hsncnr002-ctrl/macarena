const SUPABASE_URL = "https://zzlznefibfjtctwovexi.supabase.co";

function response(res, status, data) {
  return res.status(status).json(data);
}

module.exports = async (req, res) => {
  if (!["GET", "POST"].includes(req.method)) {
    return response(res, 405, { error: "Method not allowed" });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceKey) {
    return response(res, 500, { error: "Sunucu anahtarı bulunamadı." });
  }

  try {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

    if (!token) {
      return response(res, 401, { error: "Giriş gerekli." });
    }

    const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${token}`
      }
    });

    if (!authResponse.ok) {
      return response(res, 401, { error: "Oturum geçersiz." });
    }

    const authUser = await authResponse.json();

    const adminCheck = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${authUser.id}&select=is_admin`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`
        }
      }
    );

    const adminRows = await adminCheck.json();

    if (!adminRows[0] || adminRows[0].is_admin !== true) {
      return response(res, 403, { error: "Yönetici yetkisi gerekli." });
    }

    const headers = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json"
    };

    if (req.method === "GET") {
      const result = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?select=id,username,balance,is_admin,active,created_at&order=created_at.desc`,
        { headers }
      );

      const users = await result.json();

      if (!result.ok) {
        return response(res, 500, { error: users.message || "Kullanıcılar alınamadı." });
      }

      return response(res, 200, { success: true, users });
    }

    const body = req.body || {};

    if (body.action === "create") {
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");

      if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        return response(res, 400, {
          error: "Kullanıcı adı 3-20 karakter olmalı; harf, rakam ve _ kullanılabilir."
        });
      }

      if (password.length < 6) {
        return response(res, 400, { error: "Şifre en az 6 karakter olmalı." });
      }

      const created = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          email: `${username}@users.macarena.invalid`,
          password,
          email_confirm: true,
          user_metadata: { username }
        })
      });

      const createdUser = await created.json();

      if (!created.ok) {
        return response(res, 400, {
          error: createdUser.msg || createdUser.message || "Hesap oluşturulamadı."
        });
      }

      return response(res, 200, {
        success: true,
        message: "Kullanıcı oluşturuldu.",
        username
      });
    }

    if (body.action === "update") {
      const id = String(body.id || "");
      const balance = Number(body.balance);

      if (!id || !Number.isSafeInteger(balance) || balance < 0 || balance > 100000000) {
        return response(res, 400, { error: "Geçerli bir kullanıcı ve bakiye gir." });
      }

      if (id === authUser.id) {
        return response(res, 400, { error: "Kendi hesabının bakiyesini bu panelden değiştiremezsin." });
      }

      const result = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { ...headers, Prefer: "return=minimal" },
          body: JSON.stringify({ balance })
        }
      );

      if (!result.ok) {
        return response(res, 500, { error: "Bakiye güncellenemedi." });
      }

      return response(res, 200, { success: true, message: "Bakiye güncellendi." });
    }

    if (body.action === "status") {
      const id = String(body.id || "");
      const active = body.active;

      if (!id || typeof active !== "boolean" || id === authUser.id) {
        return response(res, 400, { error: "Geçersiz hesap işlemi." });
      }

      const result = await fetch(
        `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { ...headers, Prefer: "return=minimal" },
          body: JSON.stringify({ active })
        }
      );

      if (!result.ok) {
        return response(res, 500, { error: "Hesap durumu değiştirilemedi." });
      }

      return response(res, 200, { success: true, message: "Hesap durumu güncellendi." });
    }

    return response(res, 400, { error: "Bilinmeyen işlem." });

  } catch (error) {
    return response(res, 500, { error: "Sunucu hatası: " + error.message });
  }
};
