require("dotenv").config();
const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const PRODUCTS_FILE = path.join(DATA_DIR, "products.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const initialProducts = [
  { id: "tel-001", name: "Smartphone Android", category: "Téléphones", price: 85000, stock: 8, description: "Smartphone Android, double SIM, grande autonomie.", image: "", active: true },
  { id: "pc-001", name: "Ordinateur portable", category: "Ordinateurs", price: 245000, stock: 4, description: "Ordinateur portable pour les études et le travail.", image: "", active: true },
  { id: "audio-001", name: "Casque Bluetooth", category: "Écouteurs et casques", price: 18000, stock: 12, description: "Casque sans fil avec son immersif.", image: "", active: true },
  { id: "acc-001", name: "Souris sans fil", category: "Accessoires informatiques", price: 7500, stock: 15, description: "Souris ergonomique sans fil.", image: "", active: true },
  { id: "bat-001", name: "Chargeur rapide USB-C", category: "Chargeurs et batteries", price: 6500, stock: 20, description: "Chargeur rapide USB-C. Vérifiez la compatibilité avec votre appareil.", image: "", active: true }
];

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf8");
}
if (!fs.existsSync(PRODUCTS_FILE)) writeJson(PRODUCTS_FILE, initialProducts);
if (!fs.existsSync(ORDERS_FILE)) writeJson(ORDERS_FILE, []);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "200kb" }));
app.use(session({
  name: "techstore.sid",
  secret: process.env.SESSION_SECRET || "replace-this-session-secret-before-production",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 8 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

const requireAdmin = (req, res, next) => req.session && req.session.isAdmin
  ? next() : res.status(401).json({ error: "Authentification administrateur requise." });

app.get("/api/products", (req, res) => {
  res.json(readJson(PRODUCTS_FILE, []).filter(p => p.active));
});

app.post("/api/admin/login", (req, res) => {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected === "ChangezMoiAvecUnMotDePasseLong") {
    return res.status(503).json({ error: "Configurez ADMIN_PASSWORD dans le fichier .env avant d'utiliser l'administration." });
  }
  const password = String(req.body.password || "");
  const a = Buffer.from(password), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Mot de passe incorrect." });
  }
  req.session.isAdmin = true;
  res.json({ ok: true });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});
app.get("/api/admin/orders", requireAdmin, (req, res) => {
  res.json(readJson(ORDERS_FILE, []).slice().reverse());
});
app.get("/api/admin/products", requireAdmin, (req, res) => {
  res.json(readJson(PRODUCTS_FILE, []));
});
app.post("/api/admin/products", requireAdmin, (req, res) => {
  const { name, category, price, stock, description, image } = req.body;
  if (!name || !category || !Number.isInteger(Number(price)) || Number(price) < 1 || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
    return res.status(400).json({ error: "Nom, catégorie, prix entier positif et stock valide obligatoires." });
  }
  const products = readJson(PRODUCTS_FILE, []);
  const product = { id: crypto.randomUUID(), name: String(name).slice(0,100), category: String(category).slice(0,80),
    price: Number(price), stock: Number(stock), description: String(description || "").slice(0,500),
    image: String(image || "").slice(0,500), active: true };
  products.push(product); writeJson(PRODUCTS_FILE, products); res.status(201).json(product);
});
app.put("/api/admin/products/:id", requireAdmin, (req, res) => {
  const products = readJson(PRODUCTS_FILE, []);
  const i = products.findIndex(p => p.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: "Produit introuvable." });
  const p = req.body;
  products[i] = { ...products[i], name: String(p.name || products[i].name).slice(0,100),
    category: String(p.category || products[i].category).slice(0,80),
    price: Number.isInteger(Number(p.price)) && Number(p.price) > 0 ? Number(p.price) : products[i].price,
    stock: Number.isInteger(Number(p.stock)) && Number(p.stock) >= 0 ? Number(p.stock) : products[i].stock,
    description: String(p.description ?? products[i].description).slice(0,500),
    image: String(p.image ?? products[i].image).slice(0,500),
    active: p.active === undefined ? products[i].active : Boolean(p.active) };
  writeJson(PRODUCTS_FILE, products); res.json(products[i]);
});
app.delete("/api/admin/products/:id", requireAdmin, (req, res) => {
  const products = readJson(PRODUCTS_FILE, []);
  const i = products.findIndex(p => p.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: "Produit introuvable." });
  products[i].active = false; writeJson(PRODUCTS_FILE, products); res.json({ ok: true });
});

app.post("/api/checkout", async (req, res) => {
  try {
    const { customer, items, provider } = req.body;
    if (!customer || !customer.name || !customer.phone || !customer.city || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: "Complétez votre nom, téléphone, ville et panier." });
    }
    if (!["MTN_MOMO_CMR", "ORANGE_CMR"].includes(provider)) {
      return res.status(400).json({ error: "Choisissez MTN Mobile Money ou Orange Money." });
    }
    const phone = String(customer.phone).replace(/[\s.-]/g, "");
    if (!/^(\+?237)?6\d{8}$/.test(phone)) return res.status(400).json({ error: "Numéro camerounais invalide. Exemple : 6XXXXXXXX." });

    const products = readJson(PRODUCTS_FILE, []);
    let total = 0;
    const lines = [];
    for (const item of items) {
      const p = products.find(x => x.id === item.id && x.active);
      const qty = Number(item.quantity);
      if (!p || !Number.isInteger(qty) || qty < 1 || qty > 20) return res.status(400).json({ error: "Un article du panier est invalide." });
      if (p.stock < qty) return res.status(400).json({ error: `Stock insuffisant pour ${p.name}.` });
      total += p.price * qty;
      lines.push({ id: p.id, name: p.name, price: p.price, quantity: qty });
    }
    const orderId = "TSC-" + Date.now().toString(36).toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase();
    const order = {
      id: orderId, customer: { name: String(customer.name).slice(0,100), phone, city: String(customer.city).slice(0,100), address: String(customer.address || "").slice(0,250) },
      items: lines, total, provider, status: "EN_ATTENTE_PAIEMENT", createdAt: new Date().toISOString()
    };

    if (!process.env.DROPME_API_KEY) {
      return res.status(503).json({ error: "Le paiement réel n'est pas encore activé. L'administrateur doit ajouter la clé API Dropme dans .env. Aucune somme n'a été débitée." });
    }

    const callbackUrl = (process.env.BASE_URL || "").replace(/\/$/, "") + "/webhooks/dropme";
    if (!callbackUrl.startsWith("https://")) return res.status(503).json({ error: "Configurez BASE_URL avec une adresse HTTPS publique avant d'activer les paiements." });

    const paymentResponse = await fetch("https://dropme.cm/api/v1/payments/mobile-money/initiate", {
      method: "POST",
      headers: { "Authorization": `Bearer ${process.env.DROPME_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ phone: phone.startsWith("+") ? phone.slice(1) : phone.startsWith("237") ? phone : "237" + phone,
        amount: total, provider, currency: "XAF", country: "CMR", externalReference: orderId, callbackUrl })
    });
    const payment = await paymentResponse.json().catch(() => ({}));
    if (!paymentResponse.ok || !payment.depositId) {
      return res.status(502).json({ error: payment.error || "Impossible de lancer le paiement. Réessayez ou contactez la boutique." });
    }
    order.depositId = payment.depositId;
    const orders = readJson(ORDERS_FILE, []);
    orders.push(order); writeJson(ORDERS_FILE, orders);
    res.status(202).json({ ok: true, orderId, status: "PENDING", message: "Demande de paiement envoyée. Validez la demande sur votre téléphone." });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Erreur serveur lors de la commande." });
  }
});

app.post("/webhooks/dropme", (req, res) => {
  // Le fournisseur demande une réponse rapide. Le dépôt doit exister chez nous
  // et le montant doit correspondre avant de marquer la commande comme payée.
  res.status(200).json({ received: true });
  const { depositId, status, amount, currency } = req.body || {};
  if (!depositId || !status) return;
  const orders = readJson(ORDERS_FILE, []);
  const order = orders.find(o => o.depositId === depositId);
  if (!order || order.paymentProcessed) return;
  if (String(amount) !== String(order.total) || (currency && currency !== "XAF")) return;
  if (status === "COMPLETED") {
    order.status = "PAYEE"; order.paymentProcessed = true; order.paidAt = new Date().toISOString();
    const products = readJson(PRODUCTS_FILE, []);
    for (const line of order.items) {
      const p = products.find(x => x.id === line.id);
      if (p) p.stock = Math.max(0, p.stock - line.quantity);
    }
    writeJson(PRODUCTS_FILE, products);
  } else if (["FAILED", "CANCELED", "TIMEOUT", "REJECTED"].includes(status)) {
    order.status = status; order.paymentProcessed = true;
  }
  writeJson(ORDERS_FILE, orders);
});

app.get("/api/health", (req, res) => res.json({ ok: true }));
app.listen(PORT, () => console.log(`TECH STORE CAMEROUN disponible sur http://localhost:${PORT}`));
