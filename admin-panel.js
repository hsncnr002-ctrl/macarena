
(() => {
  const style = document.createElement("style");
  style.textContent = `
    #admin .admin-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
    #admin .admin-user{background:#192b42;border:1px solid #344762;border-radius:10px;padding:14px;margin:12px 0}
    #admin .admin-actions{display:flex;gap:8px;flex-wrap:wrap}
    #admin .admin-actions input{max-width:150px}
    #admin .admin-message{margin:12px 0;color:#38d996}
    #admin .admin-user small{color:#9eacc4}
    #auth .grid .card:nth-child(2){display:none}
  `;
  document.head.appendChild(style);

  const authCard = document.querySelector("#auth .grid .card");
  if (authCard) {
    authCard.querySelector("h3").textContent = "Kullanıcı Adı ile Giriş";
    authCard.querySelector("label").textContent = "Kullanıcı adı";
    const field = authCard.querySelector("#loginEmail");
    field.type = "text";
    field.placeholder = "Kullanıcı adın";
  }

  const authTitle = document.querySelector("#auth h2");
  if (authTitle) authTitle.textContent = "Giriş Yap";

  window.register = async () => {
    document.getElementById("authMessage").textContent =
      "Yeni hesapları yalnızca yönetici oluşturabilir.";
  };

  window.login = async () => {
    const username = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const msg = document.getElementById("authMessage");

    if (!username || !password) {
      msg.textContent = "Kullanıcı adı ve şifre gir.";
      return;
    }

    msg.textContent = "Giriş yapılıyor...";

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Giriş başarısız.");

      const { data, error } = await db.auth.setSession({
        access_token: result.session.access_token,
        refresh_token: result.session.refresh_token
      });

      if (error) throw error;

      currentUser = data.user;
      await loadProfile();

      if (!profile) throw new Error("Hesap profili yüklenemedi.");

      msg.textContent = "Giriş başarılı.";
      showPage("account", document.querySelectorAll("nav button")[4]);

    } catch (error) {
      msg.textContent = error.message || "Giriş yapılamadı.";
    }
  };

  function escape(value) {
    return String(value).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  async function adminRequest(method = "GET", body = null) {
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;

    if (!token) throw new Error("Önce giriş yapmalısın.");

    const response = await fetch("/api/admin/users", {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });

    const result = await response.json();

    if (!response.ok) throw new Error(result.error || "İşlem başarısız.");

    return result;
  }

  window.loadAdminPanel = async () => {
    const box = document.getElementById("admin");

    if (!currentUser || !profile || profile.is_admin !== true) {
      box.innerHTML = `
        <h2>Yönetim Paneli</h2>
        <div class="card">Bu bölüme yalnızca yönetici erişebilir.</div>`;
      return;
    }

    box.innerHTML = `
      <h2>Yönetim Paneli</h2>

      <div class="card">
        <h3>Yeni Kullanıcı Oluştur</h3>
        <div class="admin-form">
          <div>
            <label>Kullanıcı adı</label>
            <input id="newUsername" placeholder="Örn: oyuncu01">
          </div>
          <div>
            <label>Şifre</label>
            <input id="newPassword" type="password" placeholder="En az 6 karakter">
          </div>
          <div>
            <label>Başlangıç sanal puanı</label>
            <input id="newBalance" type="number" min="0" value="1000">
          </div>
        </div>
        <button class="primary" onclick="createAdminUser()">Hesap Oluştur</button>
        <p id="createMessage" class="admin-message"></p>
      </div>

      <div class="card">
        <h3>Kullanıcılar</h3>
        <button class="primary" onclick="loadAdminUsers()">Listeyi Yenile</button>
        <div id="adminUsers">Kullanıcılar yükleniyor...</div>
      </div>
    `;

    await loadAdminUsers();
  };

  window.createAdminUser = async () => {
    const msg = document.getElementById("createMessage");
    const username = document.getElementById("newUsername").value.trim();
    const password = document.getElementById("newPassword").value;
    const balance = Number(document.getElementById("newBalance").value);

    if (!/^[a-z0-9_]{3,20}$/i.test(username)) {
      msg.textContent = "Kullanıcı adı 3-20 karakter olmalı.";
      return;
    }

    if (password.length < 6 || !Number.isSafeInteger(balance) || balance < 0) {
      msg.textContent = "Şifre en az 6 karakter ve bakiye sıfır veya üzeri olmalı.";
      return;
    }

    msg.textContent = "Hesap oluşturuluyor...";

    try {
      await adminRequest("POST", { action: "create", username, password });

      const users = await adminRequest("GET");
      const created = users.users.find(
        u => String(u.username).toLowerCase() === username.toLowerCase()
      );

      if (created && balance !== Number(created.balance)) {
        await adminRequest("POST", {
          action: "update",
          id: created.id,
          balance
        });
      }

      msg.textContent = "Kullanıcı başarıyla oluşturuldu.";
      document.getElementById("newUsername").value = "";
      document.getElementById("newPassword").value = "";
      document.getElementById("newBalance").value = "1000";

      await loadAdminUsers();

    } catch (error) {
      msg.textContent = error.message;
    }
  };

  window.loadAdminUsers = async () => {
    const box = document.getElementById("adminUsers");
    if (!box) return;

    box.textContent = "Kullanıcılar yükleniyor...";

    try {
      const result = await adminRequest("GET");

      if (!result.users.length) {
        box.innerHTML = '<p class="muted">Henüz kullanıcı yok.</p>';
        return;
      }

      box.innerHTML = result.users.map(user => {
        const self = user.id === currentUser.id;
        const active = user.active !== false;

        return `
          <div class="admin-user">
            <strong>${escape(user.username || "İsimsiz")}</strong>
            ${user.is_admin ? '<span class="status">Yönetici</span>' : ""}
            <p class="muted">
              Bakiye: <strong>${Number(user.balance).toLocaleString("tr-TR")}</strong>
              sanal puan
            </p>
            <p>
              <span class="status">${active ? "Aktif" : "Pasif"}</span>
            </p>
            ${self ? '<small>Kendi yönetici hesabın</small>' : `
              <div class="admin-actions">
                <input type="number" min="0" id="balance-${escape(user.id)}"
                  value="${Number(user.balance)}">
                <button class="primary"
                  onclick="updateAdminBalance('${escape(user.id)}')">
                  Bakiyeyi Kaydet
                </button>
                <button class="${active ? "remove" : "primary"}"
                  onclick="toggleAdminUser('${escape(user.id)}',${!active})">
                  ${active ? "Hesabı Kapat" : "Hesabı Aç"}
                </button>
              </div>
            `}
          </div>
        `;
      }).join("");

    } catch (error) {
      box.textContent = error.message;
    }
  };

  window.updateAdminBalance = async id => {
    const input = document.getElementById("balance-" + id);
    const balance = Number(input.value);

    if (!Number.isSafeInteger(balance) || balance < 0) {
      alert("Geçerli bir bakiye gir.");
      return;
    }

    try {
      await adminRequest("POST", { action: "update", id, balance });
      alert("Bakiye güncellendi.");
      await loadAdminUsers();
    } catch (error) {
      alert(error.message);
    }
  };

  window.toggleAdminUser = async (id, active) => {
    const action = active ? "Hesap açılsın mı?" : "Hesap kapatılsın mı?";
    if (!confirm(action)) return;

    try {
      await adminRequest("POST", { action: "status", id, active });
      await loadAdminUsers();
    } catch (error) {
      alert(error.message);
    }
  };

  const oldShowPage = window.showPage;
  window.showPage = function(id, btn) {
    oldShowPage(id, btn);
    if (id === "admin") window.loadAdminPanel();
  };
})();
