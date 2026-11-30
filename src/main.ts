// Ссылка уже преобразована в формат для встраивания (embed)
// oid=-48864 (группа), id=456249172 (ID видео), hd=2 (максимальное качество), autoplay=1 (автозапуск)
const STREAM_EMBED_URL = "https://rutube.ru/video/392b4686b770bae2da6bf5ac4574add5/?r=wd";

const container = document.getElementById("player-container") as HTMLDivElement | null;

function renderPlayer(): void {
  if (!container) {
    return;
  }
  container.innerHTML = `
    <iframe 
      src="${STREAM_EMBED_URL}" 
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture;" 
      allowfullscreen>
    </iframe>
  `;
}

// карточки приходят с сервера (SQLite), но если сервер не запущен — остаются эти
type Card = {
  id: number;
  title: string;
  image: string;
  description: string;
  type: string;
  category: string;
};

let cards: Card[] = [
  { id: 1, title: "samurai jack", image: "/cards/samurai.png", description: "Самурай сражается с злым волшебником и ищет путь домой.", type: "serial", category: "аниме" },
  { id: 2, title: "naruto", image: "/cards/samurai.png", description: "Юный ниндзя мечтает стать Хокаге.", type: "serial", category: "аниме" },
  { id: 3, title: "tom and jerry", image: "/cards/samurai.png", description: "Вечное противостояние кота и мыши.", type: "serial", category: "мультики" },
  { id: 4, title: "rick and morty", image: "/cards/samurai.png", description: "Бесконечные приключения безумного учёного.", type: "serial", category: "сериалы" },
  { id: 5, title: "south park", image: "/cards/samurai.png", description: "Обычные дела жителей маленького городка.", type: "serial", category: "сериалы" },
  { id: 6, title: "АААА ВЫ ЗНААААЛИИИ??", image: "/cards/news.png", description: "Новости телеканала 2x2.", type: "news", category: "новости" },
  { id: 7, title: "новости недели", image: "/cards/news.png", description: "Собрали самое интересное за неделю.", type: "news", category: "новости" },
  { id: 8, title: "бэкстейдж", image: "/cards/soc-1.png", description: "Съёмки и жизнь телеканала за кадром.", type: "social", category: "соц сети" }
];

// какая кнопка сейчас выбрана на странице сериалов
let currentCategory = "аниме";

// токен админки живёт до закрытия вкладки
const adminTokenKey = "admin-token";
let adminToken = sessionStorage.getItem(adminTokenKey) ?? "";

function authHeaders(): Record<string, string> {
  if (!adminToken) {
    return {};
  }
  return { Authorization: `Bearer ${adminToken}` };
}

// чтобы кавычки из админки не ломали вёрстку
function safe(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSerials(): void {
  const place = document.getElementById("serials-cards") as HTMLDivElement | null;
  if (!place) {
    return;
  }

  const show = cards.filter((card) => card.type === "serial" && card.category === currentCategory);

  place.innerHTML = show.map((card) => `
    <a href="title.html?id=${card.id}" class="card-link">
      <div class="card">
        <img src="${safe(card.image)}" alt="${safe(card.title)}">
        <div class="card-shade"></div>
        <div class="card-title"><span>${safe(card.title)}</span></div>
      </div>
    </a>
  `).join("");

  if (show.length === 0) {
    place.innerHTML = `<div class="empty-category">в этой категории пока пусто</div>`;
  }
}

function initCategories(): void {
  const buttons = document.querySelectorAll(".category-button");
  if (buttons.length === 0) {
    return;
  }

  buttons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      currentCategory = button.getAttribute("data-category") ?? "аниме";
      buttons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      renderSerials();
    });
  });
}

function renderNews(): void {
  const place = document.getElementById("news-cards") as HTMLDivElement | null;
  if (!place) {
    return;
  }

  place.innerHTML = cards.filter((card) => card.type === "news").map((card) => `
    <a href="title.html?id=${card.id}" class="news-link">
      <div class="news-card">
        <img src="${safe(card.image)}" alt="${safe(card.title)}">
        <div class="news-shade"></div>
        <div class="news-text"><span>${safe(card.title)}</span></div>
      </div>
    </a>
  `).join("");
}

function renderSocialPosts(): void {
  const place = document.getElementById("social-posts") as HTMLDivElement | null;
  if (!place) {
    return;
  }

  place.innerHTML = cards.filter((card) => card.type === "social").map((card) => `
    <div class="social-post">
      <img src="${safe(card.image)}" alt="${safe(card.title)}">
      <h2>${safe(card.title)}</h2>
      <p>${safe(card.description)}</p>
    </div>
  `).join("");
}

function renderTitle(): void {
  const poster = document.getElementById("title-poster") as HTMLImageElement | null;
  const name = document.getElementById("title-name") as HTMLDivElement | null;
  const about = document.getElementById("title-about-text") as HTMLDivElement | null;
  const button = document.getElementById("title-watch") as HTMLAnchorElement | null;

  if (!poster || !name || !about || !button) {
    return;
  }

  const id = Number(new URLSearchParams(window.location.search).get("id"));
  const card = cards.find((item) => item.id === id) ?? cards.find((item) => item.type === "serial") ?? cards[0];

  poster.src = card.image;
  poster.alt = card.title;
  name.textContent = card.title;
  about.textContent = card.description;
  button.href = `live.html?id=${card.id}`;
}

function showAdminPart(): void {
  const loginForm = document.getElementById("login-form") as HTMLFormElement | null;
  const adminContent = document.getElementById("admin-content") as HTMLDivElement | null;
  if (!loginForm || !adminContent) {
    return;
  }
  loginForm.hidden = true;
  adminContent.hidden = false;
}

function hideAdminPart(): void {
  const loginForm = document.getElementById("login-form") as HTMLFormElement | null;
  const adminContent = document.getElementById("admin-content") as HTMLDivElement | null;
  if (!loginForm || !adminContent) {
    return;
  }
  loginForm.hidden = false;
  adminContent.hidden = true;
}

async function checkAdmin(): Promise<void> {
  if (!adminToken) {
    return;
  }
  try {
    const response = await fetch("/api/check", { headers: authHeaders() });
    if (response.ok) {
      showAdminPart();
      return;
    }
  } catch {
    // сервер не запущен — просто показываем форму входа
  }
  adminToken = "";
  sessionStorage.removeItem(adminTokenKey);
}

async function dropAdmin(): Promise<void> {
  if (adminToken) {
    await fetch("/api/logout", { method: "POST", headers: authHeaders() });
  }
  adminToken = "";
  sessionStorage.removeItem(adminTokenKey);
  hideAdminPart();
}

function renderAdminList(): void {
  const place = document.getElementById("admin-list") as HTMLDivElement | null;
  if (!place) {
    return;
  }

  place.innerHTML = cards.map((card) => `
    <div class="admin-item">
      <span>${safe(card.title)} — ${safe(card.type)} / ${safe(card.category)}</span>
      <button class="admin-delete" data-id="${card.id}">УДАЛИТЬ</button>
    </div>
  `).join("");

  place.querySelectorAll(".admin-delete").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = button.getAttribute("data-id");
      const response = await fetch(`/api/items?id=${id}`, {
        method: "DELETE",
        headers: authHeaders()
      });
      if (response.status === 401) {
        adminToken = "";
        sessionStorage.removeItem(adminTokenKey);
        hideAdminPart();
        return;
      }
      await loadCards();
    });
  });
}

function renderAll(): void {
  renderSerials();
  renderNews();
  renderSocialPosts();
  renderTitle();
  renderAdminList();
}

async function loadCards(): Promise<void> {
  try {
    const response = await fetch("/api/items");
    cards = await response.json() as Card[];
  } catch {
    // если сервер не запущен, просто показываем карточки из этого файла
  }
  renderAll();
}

const form = document.getElementById("add-form") as HTMLFormElement | null;
if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = (document.getElementById("card-title") as HTMLInputElement).value;
    const image = (document.getElementById("card-image") as HTMLInputElement).value;
    const description = (document.getElementById("card-description") as HTMLTextAreaElement).value;
    const type = (document.getElementById("card-type") as HTMLSelectElement).value;
    const category = (document.getElementById("card-category") as HTMLSelectElement).value;

    const response = await fetch("/api/items", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ title, image, description, type, category })
    });

    if (response.status === 401) {
      adminToken = "";
      sessionStorage.removeItem(adminTokenKey);
      hideAdminPart();
      return;
    }

    form.reset();
    await loadCards();
  });
}

const loginForm = document.getElementById("login-form") as HTMLFormElement | null;
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const password = (document.getElementById("admin-password") as HTMLInputElement).value;
    const error = document.getElementById("login-error") as HTMLDivElement | null;

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });

      if (!response.ok) {
        if (error) {
          error.textContent = "неверный пароль";
        }
        return;
      }

      const result = await response.json() as { token: string };
      adminToken = result.token;
      sessionStorage.setItem(adminTokenKey, adminToken);
      if (error) {
        error.textContent = "";
      }
      showAdminPart();
    } catch {
      if (error) {
        error.textContent = "сервер не запущен";
      }
    }
  });
}

const logoutButton = document.getElementById("admin-logout") as HTMLButtonElement | null;
if (logoutButton) {
  logoutButton.addEventListener("click", () => {
    dropAdmin();
  });
}

// Запускаем рендер сразу при загрузке скрипта
renderPlayer();
initCategories();
loadCards();
checkAdmin();
