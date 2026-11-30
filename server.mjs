import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";

// папка проекта, чтобы пути работали откуда бы ни запустить скрипт
const folder = path.dirname(fileURLToPath(import.meta.url));
const dbFile = path.join(folder, "data", "cards.sqlite");
const port = 3001;

// пароль для админки: поменяй здесь или задай ADMIN_PASSWORD при запуске
// русская х вместо латинской x тоже подойдёт, пробелы и регистр не важны
function passwordText(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/а/g, "a")
    .replace(/е/g, "e")
    .replace(/о/g, "o")
    .replace(/р/g, "p")
    .replace(/с/g, "c")
    .replace(/у/g, "y")
    .replace(/х/g, "x");
}

const ADMIN_PASSWORD = passwordText(process.env.ADMIN_PASSWORD || "2x2admin");
const tokens = new Set();

fs.mkdirSync(path.dirname(dbFile), { recursive: true });
const db = new DatabaseSync(dbFile);

// таблица с карточками сериалов, новостей и постов
db.exec(`
    CREATE TABLE IF NOT EXISTS cards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        image TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL,
        category TEXT
    )
`);

// если база была создана раньше без категории — добавляем колонку
const columns = db.prepare("PRAGMA table_info(cards)").all();
if (!columns.some((column) => column.name === "category")) {
    db.exec("ALTER TABLE cards ADD COLUMN category TEXT NOT NULL DEFAULT 'сериалы'");
    const oldCategory = db.prepare("UPDATE cards SET category = ? WHERE title = ?");
    oldCategory.run("аниме", "samurai jack");
    oldCategory.run("аниме", "naruto");
    oldCategory.run("мультики", "tom and jerry");
    oldCategory.run("сериалы", "rick and morty");
    oldCategory.run("сериалы", "south park");
    oldCategory.run("новости", "АААА ВЫ ЗНААААЛИИИ??");
    oldCategory.run("новости", "новости недели");
    oldCategory.run("соц сети", "бэкстейдж");
}

// если база пустая — кладём карточки из макета
const first = db.prepare("SELECT COUNT(*) AS n FROM cards").get();
if (first.n === 0) {
    const seed = [
        ["samurai jack", "/cards/samurai.png", "Самурай сражается с злым волшебником и ищет путь домой.", "serial", "аниме"],
        ["naruto", "/cards/samurai.png", "Юный ниндзя мечтает стать Хокаге.", "serial", "аниме"],
        ["tom and jerry", "/cards/samurai.png", "Вечное противостояние кота и мыши.", "serial", "мультики"],
        ["rick and morty", "/cards/samurai.png", "Бесконечные приключения безумного учёного.", "serial", "сериалы"],
        ["south park", "/cards/samurai.png", "Обычные дела жителей маленького городка.", "serial", "сериалы"],
        ["АААА ВЫ ЗНААААЛИИИ??", "/cards/news.png", "Новости телеканала 2x2.", "news", "новости"],
        ["новости недели", "/cards/news.png", "Собрали самое интересное за неделю.", "news", "новости"],
        ["бэкстейдж", "/cards/soc-1.png", "Съёмки и жизнь телеканала за кадром.", "social", "соц сети"]
    ];
    const add = db.prepare("INSERT INTO cards (title, image, description, type, category) VALUES (?, ?, ?, ?, ?)");
    for (const card of seed) {
        add.run(...card);
    }
}

function getItems() {
    return db.prepare("SELECT id, title, image, description, type, category FROM cards ORDER BY id").all();
}

function addItem(item) {
    const result = db.prepare("INSERT INTO cards (title, image, description, type, category) VALUES (?, ?, ?, ?, ?)").run(
        String(item.title ?? ""),
        String(item.image ?? ""),
        String(item.description ?? ""),
        String(item.type ?? "serial"),
        String(item.category ?? "сериалы")
    );
    return { id: Number(result.lastInsertRowid), ...item };
}

function deleteItem(id) {
    db.prepare("DELETE FROM cards WHERE id = ?").run(id);
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let text = "";
        req.on("data", (chunk) => {
            text += chunk;
            if (text.length > 1000000) {
                req.destroy();
            }
        });
        req.on("end", () => resolve(text));
        req.on("error", reject);
    });
}

function send(res, code, body, type) {
    res.writeHead(code, {
        "Content-Type": type,
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS"
    });
    if (typeof body === "string" || Buffer.isBuffer(body)) {
        res.end(body);
    } else {
        res.end(JSON.stringify(body));
    }
}

function contentType(file) {
    if (file.endsWith(".html")) return "text/html; charset=utf-8";
    if (file.endsWith(".css")) return "text/css; charset=utf-8";
    if (file.endsWith(".js") || file.endsWith(".mjs")) return "text/javascript; charset=utf-8";
    if (file.endsWith(".json")) return "application/json; charset=utf-8";
    if (file.endsWith(".png")) return "image/png";
    if (file.endsWith(".jpg")) return "image/jpeg";
    if (file.endsWith(".svg")) return "image/svg+xml";
    return "application/octet-stream";
}

function isAdmin(req) {
    const header = req.headers.authorization ?? "";
    return tokens.has(header.replace("Bearer ", ""));
}

function noAccess(res) {
    send(res, 401, { error: "нужен пароль" }, "application/json; charset=utf-8");
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "OPTIONS") {
        send(res, 200, "", "text/plain");
        return;
    }

    // вход в админку
    if (url.pathname === "/api/login" && req.method === "POST") {
        try {
            const { password } = JSON.parse(await readBody(req));
            if (passwordText(password) !== ADMIN_PASSWORD) {
                noAccess(res);
                return;
            }
            const token = randomUUID();
            tokens.add(token);
            send(res, 200, { token }, "application/json; charset=utf-8");
        } catch {
            send(res, 400, { error: "плохой json" }, "application/json; charset=utf-8");
        }
        return;
    }

    if (url.pathname === "/api/check" && req.method === "GET") {
        if (!isAdmin(req)) {
            noAccess(res);
            return;
        }
        send(res, 200, { ok: true }, "application/json; charset=utf-8");
        return;
    }

    if (url.pathname === "/api/logout" && req.method === "POST") {
        tokens.delete((req.headers.authorization ?? "").replace("Bearer ", ""));
        send(res, 200, { ok: true }, "application/json; charset=utf-8");
        return;
    }

    // админка читает и меняет таблицу cards в cards.sqlite
    if (url.pathname === "/api/items") {
        if (req.method === "GET") {
            send(res, 200, getItems(), "application/json; charset=utf-8");
            return;
        }

        if (req.method === "POST") {
            if (!isAdmin(req)) {
                noAccess(res);
                return;
            }
            try {
                const item = JSON.parse(await readBody(req));
                send(res, 201, addItem(item), "application/json; charset=utf-8");
            } catch {
                send(res, 400, { error: "плохой json" }, "application/json; charset=utf-8");
            }
            return;
        }

        if (req.method === "DELETE") {
            if (!isAdmin(req)) {
                noAccess(res);
                return;
            }
            deleteItem(Number(url.searchParams.get("id")));
            send(res, 200, { ok: true }, "application/json; charset=utf-8");
            return;
        }
    }

    // если сборка уже есть, раздаём её, иначе раздаём файлы проекта
    const dist = path.join(folder, "dist");
    const staticFolder = fs.existsSync(path.join(dist, "index.html")) ? dist : folder;
    let file = path.join(staticFolder, decodeURIComponent(url.pathname));

    if (url.pathname === "/" || url.pathname === "") {
        file = path.join(staticFolder, "index.html");
    }

    if (!file.startsWith(staticFolder)) {
        send(res, 403, "Forbidden", "text/plain; charset=utf-8");
        return;
    }

    fs.readFile(file, (err, data) => {
        if (err) {
            send(res, 404, "Not found", "text/plain; charset=utf-8");
            return;
        }
        send(res, 200, data, contentType(file));
    });
});

server.listen(port, () => {
    console.log(`сервер на http://localhost:${port}, база: ${dbFile}`);
});
