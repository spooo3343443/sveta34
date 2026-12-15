/* ---------- Telegram Web App ---------- */
const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
const isTelegram = !!(tg && ((tg.initData && String(tg.initData).length > 0) || (tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id)));
const tgUserId = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) ? Number(tg.initDataUnsafe.user.id) : 0;
if (tg) {
  try { tg.expand(); } catch (e) {}
  try { tg.ready(); } catch (e) {}
  try { tg.setHeaderColor((tg.themeParams && tg.themeParams.bg_color) || "#fdf2f6"); } catch (e) {}
  try { tg.setBackgroundColor((tg.themeParams && tg.themeParams.bg_color) || "#fdf2f6"); } catch (e) {}
}

// ---------- Элементы ----------
const menuCards = document.querySelectorAll(".menu-card");
const views = document.querySelectorAll(".view");
const serviceSelect = document.getElementById("serviceSelect");
const dateInput = document.getElementById("dateInput");
const timeSelect = document.getElementById("timeSelect");
const bookingForm = document.getElementById("bookingForm");
const bookingMsg = document.getElementById("bookingMsg");
const btnOpenBooking = document.getElementById("btnOpenBooking");
const statusBanner = document.getElementById("statusBanner");

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function localDate(d) {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
}

// ---------- Права администратора ----------
let adminIds = [8179871244, 7341549876];
let allServices = [];
let allWorks = [];

function currentUserId() {
  const user = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  if (user && user.id) return Number(user.id);
  const p = new URLSearchParams(window.location.search);
  if (p.get("admin") === "1") return adminIds[0];
  return 0;
}
function isAdmin() { return adminIds.includes(currentUserId()); }

function applyAdminUI() {
  const card = document.querySelector('.menu-card[data-tab="admin"]');
  const view = document.getElementById("view-admin");
  if (card) card.hidden = !isAdmin();
  if (view && !isAdmin()) view.classList.remove("active");
}

fetch("config.json?t=" + Date.now())
  .then((r) => r.json())
  .then((cfg) => {
    if (cfg && Array.isArray(cfg.admin_ids)) {
      adminIds = cfg.admin_ids.map(Number);
      applyAdminUI();
      renderWorks(allWorks);
      renderAdminLists();
    }
  })
  .catch(() => {});

// ---------- Переключение вкладок ----------
function showTab(tabName) {
  views.forEach((v) => v.classList.toggle("active", v.id === `view-${tabName}`));
  if (tabName !== "home") {
    const section = document.querySelector(".views");
    if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

menuCards.forEach((card) => {
  card.addEventListener("click", () => {
    const tab = card.getAttribute("data-tab");
    if (tab) showTab(tab);
  });
});
if (btnOpenBooking) {
  btnOpenBooking.addEventListener("click", () => showTab("booking"));
}

// ---------- Статус записи ----------
function showStatus(status, data) {
  if (!statusBanner) return;
  if (status === "confirmed") status = "accepted";
  else if (status === "offered") status = "reschedule";
  const svc = (data && data.service) ? data.service : "услугу";
  const dt = (data && data.date) || "";
  const tm = (data && data.time) || "";
  let text = "";
  if (status === "accepted") text = `Вас ждут на ${svc} ${dt} в ${tm}.`;
  else if (status === "rejected") text = `Мастер отклонил запись на ${svc} ${dt} в ${tm}.`;
  else if (status === "reschedule") {
    const offer = (data && data.offer) || "";
    text = offer ? `Мастер предлагает другое время: ${offer}.` : `Мастер предлагает другое время для записи на ${svc}.`;
  } else if (status === "new") text = "Запись отправлена. Ожидайте подтверждения мастера.";
  else { statusBanner.hidden = true; statusBanner.textContent = ""; return; }
  statusBanner.textContent = text;
  statusBanner.hidden = false;
}
(function initStatusFromQuery() {
  const p = new URLSearchParams(window.location.search);
  const status = p.get("status");
  if (status) showStatus(status, {
    service: p.get("service") || "",
    date: p.get("date") || "",
    time: p.get("time") || "",
    offer: p.get("offer") || "",
  });
})();

// ---------- Услуги ----------
const DEFAULT_SERVICES = [
  { id: 1, name: "Классический маникюр", price: "595 ₽ (вместо 700 ₽)", duration: "Маникюр", icon: "classic" },
  { id: 2, name: "Аппаратный маникюр", price: "680 ₽ (вместо 800 ₽)", duration: "Маникюр", icon: "hardware" },
  { id: 3, name: "Комбинированный маникюр", price: "680 ₽ (вместо 800 ₽)", duration: "Маникюр", icon: "combined" },
  { id: 4, name: "Однотонное покрытие (гель-лак)", price: "850 ₽ (вместо 1000 ₽)", duration: "Покрытие", icon: "onetone" },
  { id: 5, name: "Простой дизайн", price: "от 85 до 255 ₽ (вместо 100–300 ₽)", duration: "Покрытие", icon: "design" },
  { id: 6, name: "Наращивание с покрытием", price: "1190 ₽ (вместо 1400 ₽)", duration: "Наращивание", icon: "extensions" },
  { id: 7, name: "Коррекция наращивания", price: "1020 ₽ (вместо 1200 ₽)", duration: "Наращивание", icon: "correction" },
  { id: 8, name: "Экстра длина", price: "+150 ₽ к прайсу", duration: "Наращивание", icon: "length" },
  { id: 9, name: "Снятие покрытия", price: "255 ₽ (вместо 300 ₽)", duration: "Дополнительные услуги", icon: "removal" },
  { id: 10, name: "Укрепление ногтей базой", price: "255 ₽ (вместо 300 ₽)", duration: "Дополнительные услуги", icon: "strengthen" },
  { id: 11, name: "Ремонт одного ногтя", price: "85 ₽ (вместо 100 ₽)", duration: "Дополнительные услуги", icon: "repair" },
];

const ICONS = {
  classic: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/></svg>',
  hardware: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M13 2L4 14h7l-1 8 10-12h-7z"/></svg>',
  combined: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/></svg>',
  onetone: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z"/></svg>',
  design: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6L7.1 17.2 8 11.7 4 7.8 9.5 7z"/></svg>',
  extensions: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 7h6v10H7zM13 9h4v6h-4"/></svg>',
  correction: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20h4l10-10-4-4L4 16v4z"/></svg>',
  length: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M8 9l4-4 4 4M8 15l4 4 4-4"/></svg>',
  removal: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 8h12l-1 12H7L6 8zm3-3h6l1 3H8l1-3z"/></svg>',
  strengthen: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z"/></svg>',
  repair: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.5 5.5a3 3 0 00-4 4L4 16l4 4 6.5-6.5a3 3 0 004-4l-3 3-2-2 3-3z"/></svg>',
};

function renderServices(services) {
  if (!serviceSelect) return;
  serviceSelect.innerHTML = services
    .map((s) => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)} — ${escapeHtml(s.price)} (${escapeHtml(s.duration)})</option>`)
    .join("");
}
function renderPriceTable(services) {
  const tbody = document.querySelector("#priceTable tbody") || document.querySelector("#priceBody") || document.querySelector(".price-table tbody");
  if (!tbody) return;
  tbody.innerHTML = services
    .map((s) => `<tr><td class="srv-name" data-label="Услуга"><span class="srv-icon">${ICONS[s.icon] || ICONS.classic}</span>${escapeHtml(s.name)}</td><td data-label="Цена">${escapeHtml(s.price)}</td><td data-label="Категория">${escapeHtml(s.duration)}</td></tr>`)
    .join("");
}

// Сразу показываем дефолт (важно при открытии file://)
allServices = DEFAULT_SERVICES;
renderServices(DEFAULT_SERVICES);
renderPriceTable(DEFAULT_SERVICES);

fetch("services.json?t=" + Date.now())
  .then((r) => { if (!r.ok) throw new Error("http"); return r.json(); })
  .then((data) => {
    allServices = (Array.isArray(data) && data.length) ? data : DEFAULT_SERVICES;
    renderServices(allServices);
    renderPriceTable(allServices);
    renderAdminLists();
  })
  .catch(() => { allServices = DEFAULT_SERVICES; renderServices(DEFAULT_SERVICES); renderPriceTable(DEFAULT_SERVICES); renderAdminLists(); });
// ---------- Портфолио ----------
const worksGrid = document.getElementById("worksGrid");
function renderWorks(works) {
  if (!worksGrid) return;
  if (!works || works.length === 0) {
    worksGrid.innerHTML = '<p class="card-sub">Пока работ нет.</p>';
    return;
  }
  worksGrid.innerHTML = works
    .map((w) => {
      const id = w.id !== undefined ? w.id : 0;
      const del = isAdmin() ? `<button type="button" class="work-del" data-work-gallery-del="${id}">Удалить</button>` : "";
      return `<figure class="work-card"><img src="${escapeHtml(w.image)}" alt="${escapeHtml(w.title)}" loading="lazy"><figcaption>${escapeHtml(w.title)}${del}</figcaption></figure>`;
    })
    .join("");
}
const DEFAULT_WORKS = [
  { id: 1, title: "Глиттер на длинных ногтях", image: "works/1.jpg" },
  { id: 2, title: "Классический маникюр", image: "works/2.jpg" },
  { id: 3, title: "Палитра оттенков", image: "works/3.jpg" },
  { id: 4, title: "Белый дизайн на квадратных ногтях", image: "works/4.jpg" },
  { id: 5, title: "Красный маникюр", image: "works/5.jpg" },
];

// Сразу показываем дефолт (важно при открытии file://)
allWorks = DEFAULT_WORKS;
renderWorks(DEFAULT_WORKS);

fetch("works.json?t=" + Date.now())
  .then((r) => { if (!r.ok) throw new Error("http"); return r.json(); })
  .then((data) => {
    allWorks = Array.isArray(data) && data.length ? data : DEFAULT_WORKS;
    renderWorks(allWorks);
    renderAdminLists();
  })
  .catch(() => {
    allWorks = DEFAULT_WORKS;
    renderWorks(DEFAULT_WORKS);
    renderAdminLists();
  });

// ---------- Даты и время ----------
const today = new Date();
const maxDate = new Date();
maxDate.setDate(today.getDate() + 30);
if (dateInput) {
  dateInput.min = localDate(today);
  dateInput.max = localDate(maxDate);
  dateInput.value = localDate(today);
}

const TIME_SLOTS = ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];
function renderTimeSlots() {
  if (!timeSelect) return;
  timeSelect.innerHTML = TIME_SLOTS.map((t) => `<option value="${t}">${t}</option>`).join("");
}
renderTimeSlots();

// ---------- Отправка записи ----------
if (bookingForm) {
  bookingForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const formData = new FormData(bookingForm);
    const payload = {
      action: "booking",
      name: String(formData.get("name") || "").trim(),
      username: String(formData.get("username") || "").trim(),
      service: String(formData.get("service") || ""),
      date: String(formData.get("date") || ""),
      time: String(formData.get("time") || ""),
      comment: String(formData.get("comment") || "").trim(),
      user_id: tgUserId,
    };
    if (!payload.name || !payload.username) return;
    const btn = bookingForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    if (bookingMsg) { bookingMsg.textContent = "Отправляем..."; bookingMsg.style.color = "#c2185b"; }

    // Важно: sendData работает только когда мини-приложение открыто внутри Telegram
    const finishOk = () => {
      showStatus("new", {});
      if (bookingMsg) { bookingMsg.textContent = "\u0417\u0430\u043f\u0438\u0441\u044c \u043e\u0442\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0430! \u0416\u0434\u0451\u043c \u043e\u0442\u0432\u0435\u0442\u0430 \u043e\u0442 \u043c\u0430\u0441\u0442\u0435\u0440\u0430."; bookingMsg.style.color = "#2e7d32"; }
      bookingForm.reset();
      if (dateInput) dateInput.value = localDate(today);
      if (btn) btn.disabled = false;
    };
    const finishErr = (text) => {
      if (bookingMsg) { bookingMsg.textContent = text; bookingMsg.style.color = "#c2185b"; }
      if (btn) btn.disabled = false;
    };

    // 1) Main path: POST straight to the bot's own server (it serves this page)
    fetch("api/booking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res && res.ok) finishOk();
        else finishErr("\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0437\u0430\u043f\u0438\u0441\u044c: " + ((res && res.error) || "\u043e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430"));
      })
      .catch(() => {
        // 2) Fallback: tg.sendData inside Telegram (works when page is on GitHub Pages)
        if (isTelegram) {
          try {
            tg.sendData(JSON.stringify(payload));
            finishOk();
          } catch (err) {
            finishErr("\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043e\u0442\u043f\u0440\u0430\u0432\u0438\u0442\u044c \u0437\u0430\u043f\u0438\u0441\u044c. \u041f\u043e\u043f\u0440\u043e\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0435 \u0440\u0430\u0437 \u0447\u0435\u0440\u0435\u0437 Telegram.");
          }
        } else {
          finishErr("\u0421\u0435\u0440\u0432\u0435\u0440 \u043d\u0435\u0434\u043e\u0441\u0442\u0443\u043f\u0435\u043d. \u0417\u0430\u043f\u0443\u0441\u0442\u0438\u0442\u0435 \u0431\u043e\u0442\u0430 \u0447\u0435\u0440\u0435\u0437 start.bat \u0438 \u043e\u0442\u043a\u0440\u043e\u0439\u0442\u0435 \u043c\u0438\u043d\u0438-\u043f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u0435 \u0438\u0437 Telegram.");
        }
      });

  });
}

// ---------- Админ ----------
function renderAdminLists() {
  if (!isAdmin()) return;
  const priceList = document.getElementById("adminPriceList");
  const worksList = document.getElementById("adminWorksList");
  if (priceList) {
    priceList.innerHTML = (allServices || []).map((s, i) => {
      const id = s.id !== undefined ? s.id : i + 1;
      return `<div class="admin-row"><span>${escapeHtml(s.name)}</span><input type="text" value="${escapeHtml(s.price)}" data-price-id="${id}"><button type="button" data-price-save="${id}">Сохранить</button><button type="button" data-price-del="${id}">Удалить</button></div>`;
    }).join("") || '<p class="card-sub">Позиции пока нет.</p>';
  }
  if (worksList) {
    worksList.innerHTML = (allWorks || []).length
      ? allWorks.map((w, i) => {
          const id = w.id !== undefined ? w.id : i + 1;
          return `<div class="admin-row"><span>${escapeHtml(w.title)}</span><button type="button" data-work-del="${id}">Удалить</button></div>`;
        }).join("")
      : '<p class="card-sub">Пока работ нет.</p>';
  }
}

function adminMessage(text, ok) {
  const el = document.getElementById("adminMsg");
  if (el) { el.textContent = text; el.style.color = ok ? "#2e7d32" : "#c2185b"; }
}

async function apiPost(payload) {
  const r = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return r.json();
}

async function refreshData() {
  try {
    const s = await (await fetch("services.json?t=" + Date.now())).json();
    allServices = (Array.isArray(s) && s.length) ? s : DEFAULT_SERVICES;
    renderServices(allServices); renderPriceTable(allServices);
  } catch (e) {}
  try {
    const w = await (await fetch("works.json?t=" + Date.now())).json();
    allWorks = (Array.isArray(w) && w.length) ? w : DEFAULT_WORKS;
    renderWorks(allWorks);
  } catch (e) {}
  renderAdminLists();
}

async function sendAdminAction(payload, successText) {
  // В браузере (localhost) используем локальный API бота
  if (!isTelegram) {
    try {
      const res = await apiPost(payload);
      if (!res.ok) return adminMessage("Ошибка: " + (res.error || "не удалось"), false);
      adminMessage(successText, true);
      await refreshData();
    } catch (e) {
      adminMessage("Нет связи с сервером бота. Запустите bot.py и откройте http://localhost:8000", false);
    }
    return;
  }
  try { tg.sendData(JSON.stringify(payload)); } catch (e) {}
  adminMessage(successText, true);
  setTimeout(refreshData, 1200);
}

document.addEventListener("click", (e) => {
  const priceBtn = e.target.closest("[data-price-save]");
  if (priceBtn) {
    const id = priceBtn.getAttribute("data-price-save");
    const input = document.querySelector(`[data-price-id="${id}"]`);
    if (input) sendAdminAction({ action: "price_edit", id: Number(id), price: input.value.trim() }, "Цена сохранена.");
    return;
  }
  const priceDel = e.target.closest("[data-price-del]");
  if (priceDel) {
    const id = priceDel.getAttribute("data-price-del");
    if (confirm("Удалить позицию из прайса?")) sendAdminAction({ action: "price_del", id: Number(id) }, "Позиция удалена.");
    return;
  }
  const workBtn = e.target.closest("[data-work-del]");
  if (workBtn) {
    const id = workBtn.getAttribute("data-work-del");
    if (confirm("Удалить работу?")) sendAdminAction({ action: "work_del", id: Number(id) }, "Работа удалена.");
    return;
  }
  const galleryDel = e.target.closest("[data-work-gallery-del]");
  if (galleryDel) {
    const id = galleryDel.getAttribute("data-work-gallery-del");
    if (confirm("Удалить эту работу?")) sendAdminAction({ action: "work_del", id: Number(id) }, "Работа удалена.");
  }
});

const adminPriceAdd = document.getElementById("adminPriceAdd");
if (adminPriceAdd) {
  adminPriceAdd.addEventListener("click", () => {
    const name = document.getElementById("adminPriceName").value.trim();
    const price = document.getElementById("adminPricePrice").value.trim();
    const category = document.getElementById("adminPriceCategory").value.trim();
    if (!name || !price) return adminMessage("Введите название и цену.", false);
    sendAdminAction({ action: "price_add", name, price, category }, "Позиция добавлена.");
  });
}

const adminWorkAdd = document.getElementById("adminWorkAdd");
if (adminWorkAdd) {
  adminWorkAdd.addEventListener("click", () => {
    const title = document.getElementById("adminWorkTitle").value.trim();
    const image = document.getElementById("adminWorkImage").value.trim();
    if (!title || !image.startsWith("http")) return adminMessage("Нужны название и ссылка на картинку.", false);
    sendAdminAction({ action: "work_add", title, image }, "Работа добавлена.");
  });
}

const adminWorkUpload = document.getElementById("adminWorkUpload");
if (adminWorkUpload) {
  adminWorkUpload.addEventListener("click", () => {
    const fileInput = document.getElementById("adminWorkFile");
    const titleInput = document.getElementById("adminWorkTitle");
    const title = titleInput ? titleInput.value.trim() : "";
    const file = fileInput && fileInput.files ? fileInput.files[0] : null;
    if (!file) return adminMessage("Сначала выберите фото.", false);

    const reader = new FileReader();
    reader.onload = () => {
      adminMessage("Загружаем фото...", true);
      fetch("/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title || file.name, image_base64: reader.result }),
      })
        .then((r) => r.json())
        .then(async (res) => {
          if (!res.ok) return adminMessage("Ошибка загрузки: " + (res.error || ""), false);
          adminMessage("Фото добавлено в работы.", true);
          if (fileInput) fileInput.value = "";
          if (titleInput) titleInput.value = "";
          await refreshData();
        })
        .catch(() => adminMessage("Не удалось загрузить фото. Запустите bot.py и откройте http://localhost:8000.", false));
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Мобильность ----------
document.addEventListener("focusin", (e) => {
  const el = e.target;
  if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) {
    setTimeout(() => { try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (err) {} }, 150);
  }
});

// ---------- Инициализация ----------
showTab("home");
applyAdminUI();


// ---------- Уведомления о записях (для администратора) ----------
const BOOKINGS_POLL_MS = 15000;
let bookingsSeenMaxId = 0;
let bookingsSeenInited = false;
let bookingsLastMaxId = 0;
let bookingsFirstLoad = true;
try {
  const stored = localStorage.getItem("svet_seen_booking");
  if (stored !== null) { bookingsSeenMaxId = Number(stored) || 0; bookingsSeenInited = true; }
} catch (e) {}

function bookingStatusInfo(status) {
  const map = {
    new: { text: "Новая", cls: "new" },
    confirmed: { text: "Принята", cls: "ok" },
    accepted: { text: "Принята", cls: "ok" },
    rejected: { text: "Отклонена", cls: "no" },
    offered: { text: "Предложено время", cls: "wait" },
    reschedule: { text: "Предложено время", cls: "wait" },
  };
  return map[status] || { text: status || "—", cls: "" };
}

function setBookingBadge(n) {
  const el = document.getElementById("bookingBadge");
  if (!el) return;
  if (n > 0) { el.hidden = false; el.textContent = n > 99 ? "99+" : String(n); }
  else { el.hidden = true; el.textContent = "0"; }
}

function markBookingsSeen() {
  bookingsSeenMaxId = bookingsLastMaxId;
  bookingsSeenInited = true;
  try { localStorage.setItem("svet_seen_booking", String(bookingsSeenMaxId)); } catch (e) {}
  setBookingBadge(0);
}

function bookingsToast(text) {
  const old = document.querySelector(".booking-toast");
  if (old) old.remove();
  const t = document.createElement("div");
  t.className = "booking-toast";
  t.textContent = text;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add("show"));
  setTimeout(() => {
    t.classList.remove("show");
    setTimeout(() => { if (t.parentNode) t.remove(); }, 400);
  }, 6000);
}

function renderBookingsList(bookings) {
  const box = document.getElementById("adminRecordsList");
  if (!box) return;
  if (!bookings.length) { box.innerHTML = '<p class="card-sub">Записей пока нет.</p>'; return; }
  box.innerHTML = bookings.map((b) => {
    const st = bookingStatusInfo(b.status);
    const who = escapeHtml(b.username || "—");
    const svc = escapeHtml(b.service || "—");
    const when = escapeHtml(((b.date || "") + " " + (b.time || "")).trim() || "—");
    const id = Number(b.id) || 0;
    const canDecide = (st.cls === "new" || st.cls === "wait");
    const actions = canDecide
      ? '<span class="rec-actions">' +
        '<button class="rec-btn rec-btn-ok" data-booking="' + id + '" data-status="confirmed" title="Принять">✓</button>' +
        '<button class="rec-btn rec-btn-no" data-booking="' + id + '" data-status="rejected" title="Отклонить">✕</button>' +
        '</span>'
      : '';
    return '<div class="admin-row rec-row">' +
      '<span class="rec-main"><b>#' + id + '</b> ' + who +
      '<br><span class="card-sub">' + svc + ' · ' + when + '</span></span>' +
      '<span class="rec-st rec-' + st.cls + '">' + escapeHtml(st.text) + '</span>' +
      actions +
      '</div>';
  }).join("");
}

async function pollBookings() {
  if (!isAdmin()) return;
  let data;
  try {
    const r = await fetch("api/bookings?t=" + Date.now(), { cache: "no-store" });
    data = await r.json();
  } catch (e) {
    const box = document.getElementById("adminRecordsList");
    if (box && !box.innerHTML.trim()) {
      box.innerHTML = '<p class="card-sub">Сервер недоступен. Запустите bot.py и откройте http://localhost:8000</p>';
    }
    return;
  }
  if (!data || !data.ok || !Array.isArray(data.bookings)) return;

  const bookings = data.bookings;
  renderBookingsList(bookings);

  let maxId = 0;
  bookings.forEach((b) => { const id = Number(b.id) || 0; if (id > maxId) maxId = id; });

  // первая загрузка без сохранённого счётчика — всё считаем уже просмотренным
  if (!bookingsSeenInited) {
    bookingsSeenMaxId = maxId;
    bookingsSeenInited = true;
    try { localStorage.setItem("svet_seen_booking", String(maxId)); } catch (e) {}
  }

  const unseen = bookings.filter((b) => (Number(b.id) || 0) > bookingsSeenMaxId).length;
  setBookingBadge(unseen);

  if (!bookingsFirstLoad && maxId > bookingsLastMaxId) {
    const latest = bookings.find((b) => (Number(b.id) || 0) === maxId);
    if (latest) {
      bookingsToast("Новая запись: " + (latest.username || "") + " — " + (latest.service || "") +
        ", " + (latest.date || "") + " " + (latest.time || ""));
    }
    const view = document.getElementById("view-admin");
    if (view && view.classList.contains("active")) markBookingsSeen();
  }

  bookingsLastMaxId = maxId;
  bookingsFirstLoad = false;
}

if (isAdmin()) {
  pollBookings();
  setInterval(pollBookings, BOOKINGS_POLL_MS);
  const adminBtn = document.querySelector('.menu-card[data-tab="admin"]');
  if (adminBtn) {
    adminBtn.addEventListener("click", () => {
      pollBookings();
      setTimeout(markBookingsSeen, 600);
    });
  }
}


// ---------- Уведомления клиенту о статусе записи ----------
const MY_BOOKINGS_KEY = "svet_my_booking_status";
let myStatuses = {};
try { myStatuses = JSON.parse(localStorage.getItem(MY_BOOKINGS_KEY) || "{}") || {}; } catch (e) { myStatuses = {}; }
let myStatusFirstLoad = true;

function saveMyStatuses() {
  try { localStorage.setItem(MY_BOOKINGS_KEY, JSON.stringify(myStatuses)); } catch (e) {}
}

function applyMyBookingStatus(b) {
  const id = String(b.id);
  const prev = myStatuses[id];
  if (prev === b.status) return false;
  myStatuses[id] = b.status;
  saveMyStatuses();
  if (myStatusFirstLoad || !prev) return false;
  showStatus(b.status, {
    service: b.service || "",
    date: b.date || "",
    time: b.time || "",
    offer: b.proposed_time || "",
  });
  bookingsToast("Статус записи #" + id + ": " + (bookingStatusInfo(b.status).text || b.status));
  return true;
}

async function pollMyStatus() {
  if (!tgUserId) return;
  let data;
  try {
    const r = await fetch("api/my_bookings?user_id=" + tgUserId + "&t=" + Date.now(), { cache: "no-store" });
    data = await r.json();
  } catch (e) { return; }
  if (!data || !data.ok || !Array.isArray(data.bookings)) return;
  data.bookings.forEach(applyMyBookingStatus);
  myStatusFirstLoad = false;
}

if (tgUserId) {
  pollMyStatus();
  setInterval(pollMyStatus, 15000);
}


// Принять / отклонить запись прямо из мини-аппа
document.addEventListener("click", (e) => {
  const btn = e.target.closest ? e.target.closest(".rec-btn") : null;
  if (!btn) return;
  e.preventDefault();
  const id = Number(btn.getAttribute("data-booking")) || 0;
  const status = btn.getAttribute("data-status") || "";
  if (!id || !status) return;
  btn.disabled = true;
  fetch("api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "booking_status", id: id, status: status }),
  })
    .then((r) => r.json())
    .then((res) => {
      if (!res.ok) throw new Error(res.error || "ошибка");
      adminMessage("Запись #" + id + ": " + bookingStatusInfo(status).text +
        (res.client_notified ? ". Клиент уведомлён." : ". Клиент не уведомлён."), true);
      pollBookings();
    })
    .catch((err) => {
      adminMessage("Не удалось изменить статус: " + err.message, false);
      btn.disabled = false;
    });
});
