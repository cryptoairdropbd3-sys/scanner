import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import session from "express-session";
import { timingSafeEqual } from "node:crypto";
import OpenAI from "openai";
import "dotenv/config";

const app = express();
const PORT = Number(process.env.PORT || 3000);
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "12kb" }));

app.use(session({
  name: "flash.sid",
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 2 * 60 * 60 * 1000
  }
}));

const aiLimiter = rateLimit({
  windowMs: 60 * 1000, limit: 5,
  standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Rate limit reached. Try again in a minute." }
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5,
  standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Too many login attempts. Try again later." }
});

function sameSecret(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

app.get("/api/status", (_req, res) => {
  res.json({ scanner: "online", openaiEnabled: Boolean(process.env.OPENAI_API_KEY) });
});

app.post("/api/login", loginLimiter, (req, res) => {
  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) return res.status(503).json({ error: "AI login is not configured on the server." });
  if (!sameSecret(req.body?.password, expected)) {
    return res.status(401).json({ error: "Incorrect dashboard password." });
  }
  req.session.authenticated = true;
  res.json({ ok: true });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.post("/api/analyze", aiLimiter, async (req, res) => {
  if (!req.session?.authenticated) {
    return res.status(401).json({ error: "Login required before using AI analysis." });
  }
  const { timeframe, markets } = req.body ?? {};
  if (!Array.isArray(markets) || markets.length < 1 || markets.length > 2) {
    return res.status(400).json({ error: "Send one or two market snapshots." });
  }
  const allowed = new Set(["BTCUSDT", "ETHUSDT"]);
  for (const m of markets) {
    if (!m || !allowed.has(m.symbol) ||
        !["LONG", "SHORT", "NEUTRAL"].includes(m.bias) ||
        !Number.isFinite(m.price) || !Number.isFinite(m.rsi) ||
        !Number.isFinite(m.ema20) || !Number.isFinite(m.ema50) ||
        !Number.isFinite(m.volumeRatio) || !Number.isFinite(m.atr)) {
      return res.status(400).json({ error: "Invalid market snapshot." });
    }
  }
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: "OpenAI is disabled. Add a funded API key in server environment variables to enable it." });
  }

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: MODEL,
      store: false,
      instructions: [
        "You are a cautious crypto market research assistant.",
        "Explain only the supplied technical snapshot; do not invent live data, news, order flow, liquidity levels, FVGs, or order blocks.",
        "The supplied labels are heuristic calculations, not confirmed institutional order flow.",
        "Do not promise profit or certainty. Distinguish observation from inference.",
        "Give a concise educational read: trend, momentum, volume, possible bias, invalidation considerations, and what confirmation is missing.",
        "Do not present the snapshot's heuristic confidence as a calibrated probability.",
        "Do not tell the user to place an order. Mention that this is not financial advice."
      ].join(" "),
      input: JSON.stringify({ timeframe, markets })
    });
    res.json({ analysis: response.output_text || "No text response returned." });
  } catch (err) {
    console.error("OpenAI request failed:", err?.status || err?.message || "unknown");
    res.status(502).json({ error: "AI analysis request failed. Check server configuration and API billing." });
  }
});

app.use(express.static("public", { extensions: ["html"] }));
app.listen(PORT, "0.0.0.0", () => console.log(`FLASH AI Scanner running on port ${PORT}`));
