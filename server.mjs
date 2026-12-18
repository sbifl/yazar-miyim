// "Yazar Mıyım?" sunucusu: uygulama dosyalarını sunar ve yapay zekâ isteklerini Claude API'ye iletir.
// API anahtarı yalnızca bu sunucuda durur; tarayıcıya hiçbir zaman gönderilmez.
// Çalıştırma: npm install && ANTHROPIC_API_KEY=... npm start   (sonra http://localhost:8080)
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const here = path.dirname(fileURLToPath(import.meta.url));
const client = new Anthropic(); // ANTHROPIC_API_KEY ortam değişkeninden okunur
const PORT = Number(process.env.PORT) || 8080;
const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const MAX_BODY = 12 * 1024 * 1024;
const PER_MINUTE = Number(process.env.RATE_PER_MINUTE) || 20;

const TYPES = { ".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".ico": "image/x-icon" };
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

// Basit, bellek içi istek sınırı (IP başına dakikada PER_MINUTE istek)
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > PER_MINUTE;
}

function send(res, status, obj) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error("İstek çok büyük."), { status: 413 });
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function buildMessages(body) {
  const { messages, images = [] } = body || {};
  if (!Array.isArray(messages) || !messages.length || messages.length > 40) throw Object.assign(new Error("Geçersiz mesajlar."), { status: 400 });
  const out = messages.map((m) => {
    if (!m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 60_000)
      throw Object.assign(new Error("Geçersiz mesaj."), { status: 400 });
    return { role: m.role, content: m.content };
  });
  if (out[out.length - 1].role !== "user") throw Object.assign(new Error("Son mesaj kullanıcıdan olmalı."), { status: 400 });
  const imgs = (Array.isArray(images) ? images : []).slice(0, 3).filter((i) => i && IMAGE_TYPES.has(i.media_type) && typeof i.data === "string");
  if (imgs.length) {
    const last = out[out.length - 1];
    last.content = [
      ...imgs.map((i) => ({ type: "image", source: { type: "base64", media_type: i.media_type, data: i.data } })),
      { type: "text", text: last.content },
    ];
  }
  return out;
}

async function askClaude(body) {
  const messages = buildMessages(body);
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    // Hızlı istekler (gölge yazar) düşük, analizler orta düzeyde düşünür
    output_config: { effort: body.tier === "quick" ? "low" : "medium" },
    // Güvenlik sınıflandırıcısı bir isteği reddederse, aynı istek uygun bir modelde yeniden denenir
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
  });
  if (response.stop_reason === "refusal") return { error: true, code: "refusal", message: "Bu isteğe cevap verilemedi." };
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return { text };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/api/health") return send(res, 200, { ok: true });
    if (url.pathname === "/api/claude") {
      if (req.method !== "POST") return send(res, 405, { error: true, message: "POST kullanın." });
      const ip = req.headers["x-forwarded-for"]?.split(",")[0].trim() || req.socket.remoteAddress;
      if (limited(ip)) return send(res, 429, { error: true, code: "rate_limited", message: "Çok sık istek. Biraz bekleyin." });
      const out = await askClaude(await readBody(req));
      return send(res, out.error ? 422 : 200, out);
    }
    // Statik dosyalar: yalnızca bu klasör içindekiler
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = path.normalize(path.join(here, rel));
    if (!file.startsWith(here + path.sep) || /server\.mjs$|package(-lock)?\.json$|node_modules|\.env/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    const data = await fs.readFile(file);
    res.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(data);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return send(res, 429, { error: true, code: "rate_limited", message: "Yapay zekâ şu an yoğun. Biraz sonra deneyin." });
    if (err instanceof Anthropic.AuthenticationError) return send(res, 500, { error: true, message: "Sunucudaki API anahtarı geçersiz." });
    if (err instanceof Anthropic.BadRequestError) return send(res, 400, { error: true, message: "İstek reddedildi: " + err.message });
    if (err instanceof Anthropic.APIError) return send(res, 502, { error: true, message: `Yapay zekâ hatası (${err.status}).` });
    if (err?.code === "ENOENT") { res.writeHead(404).end(); return; }
    if (err?.status) return send(res, err.status, { error: true, message: err.message });
    if (err instanceof SyntaxError) return send(res, 400, { error: true, message: "Geçersiz JSON." });
    console.error(err);
    return send(res, 500, { error: true, message: "Sunucu hatası." });
  }
});

server.listen(PORT, () => console.log(`Yazar Mıyım? çalışıyor: http://localhost:${PORT}`));
