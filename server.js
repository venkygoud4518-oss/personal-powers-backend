require("dotenv").config();

const { MongoClient } = require("mongodb");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const {
  personalPowers,
  professionalPowers,
  personalPowerCategories
} = require("./powers");

const app = express();
const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "https://personal-powers-frontend.onrender.com";

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required");
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("Set JWT_SECRET to a random secret of at least 32 characters");
}

const client = new MongoClient(process.env.MONGODB_URI);
let usersCollection;
let selectionsCollection;

app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json({ limit: "1mb" }));

function issueToken(user) {
  return jwt.sign(
    { sub: String(user.id), email: user.email },
    JWT_SECRET,
    { expiresIn: "2h", issuer: "personal-powers-api", audience: "personal-powers-app" }
  );
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET, {
      issuer: "personal-powers-api",
      audience: "personal-powers-app"
    });
    req.auth = { userId: Number(payload.sub), email: payload.email };
    if (!Number.isSafeInteger(req.auth.userId)) throw new Error("Invalid user identity");
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired session. Please sign in again." });
  }
}

app.get("/", (_req, res) => res.json({ message: "Personal Powers Backend is running!" }));

app.get("/api/powers/personal", (_req, res) => res.json(personalPowers));
app.get("/api/powers/personal/categories", (_req, res) => res.json(personalPowerCategories));
app.get("/api/powers/professional", (_req, res) => res.json(professionalPowers));

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    if (name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid name and email address" });
    }
    if (password.length < 10 || password.length > 128) {
      return res.status(400).json({ message: "Password must be between 10 and 128 characters" });
    }

    const existingUser = await usersCollection.findOne({ email });
    if (existingUser) return res.status(409).json({ message: "An account with this email already exists" });

    const newUser = {
      id: Date.now(),
      name,
      email,
      password: await bcrypt.hash(password, 12),
      createdAt: new Date()
    };
    await usersCollection.insertOne(newUser);
    const token = issueToken(newUser);

    return res.status(201).json({
      message: "User registered successfully",
      token,
      user: { id: newUser.id, name: newUser.name, email: newUser.email }
    });
  } catch (error) {
    if (error && error.code === 11000) return res.status(409).json({ message: "An account with this email already exists" });
    next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const suppliedEmail = typeof req.body.email === "string" ? req.body.email.trim() : "";
    const email = suppliedEmail.toLowerCase();
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    // The second lookup keeps accounts created before email normalisation compatible.
    const user = await usersCollection.findOne({ email }) ||
      await usersCollection.findOne({ email: suppliedEmail });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = issueToken(user);
    return res.json({
      message: "Login successful",
      token,
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/selections", requireAuth, async (req, res, next) => {
  try {
    const selections = req.body.selections;
    if (!selections || typeof selections !== "object" || Array.isArray(selections)) {
      return res.status(400).json({ message: "A valid selections object is required" });
    }
    const entries = Object.entries(selections);
    const allowedLevels = new Set(["12", "10", "8", "6", "4", "2", "0"]);
    if (entries.length > 7 || entries.some(([level, power]) =>
      !allowedLevels.has(level) || typeof power !== "string" || !power.trim() || power.length > 120
    )) {
      return res.status(400).json({ message: "Selections contain invalid levels or power values" });
    }

    await selectionsCollection.updateOne(
      { userId: req.auth.userId },
      {
        $set: { selections, updatedAt: new Date() },
        $setOnInsert: { createdAt: new Date() }
      },
      { upsert: true }
    );
    return res.json({ message: "Personal Powers selections updated successfully" });
  } catch (error) {
    next(error);
  }
});

app.get("/api/selections/me", requireAuth, async (req, res, next) => {
  try {
    const result = await selectionsCollection.findOne({ userId: req.auth.userId });
    if (!result) return res.status(404).json({ message: "No Personal Powers selections found" });
    return res.json(result);
  } catch (error) {
    next(error);
  }
});

// Keep the old URL shape but never trust its userId: it must match the verified account.
app.get("/api/selections/:userId", requireAuth, async (req, res, next) => {
  try {
    if (Number(req.params.userId) !== req.auth.userId) {
      return res.status(403).json({ message: "You cannot access another user's selections" });
    }
    const result = await selectionsCollection.findOne({ userId: req.auth.userId });
    if (!result) return res.status(404).json({ message: "No Personal Powers selections found" });
    return res.json(result);
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error("API error:", error);
  res.status(500).json({ message: "An unexpected server error occurred" });
});

async function start() {
  await client.connect();
  const db = client.db("personal-powers");
  usersCollection = db.collection("users");
  selectionsCollection = db.collection("selections");
  await usersCollection.createIndex({ email: 1 }, { unique: true, name: "unique_user_email" });
  await selectionsCollection.createIndex({ userId: 1 }, { unique: true, name: "unique_user_selections" });
  console.log("MongoDB connected successfully!");
  app.listen(PORT, "0.0.0.0", () => console.log(`Backend server running on port ${PORT}`));
}

start().catch(error => {
  console.error("Backend startup failed:", error);
  process.exit(1);
});
