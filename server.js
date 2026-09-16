require("dotenv").config();

const { MongoClient } = require("mongodb");
const express = require("express");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const {
  personalPowers,
  professionalPowers,
  personalPowerCategories
} = require("./powers");

const app = express();
const PORT = process.env.PORT || 5001;

const client = new MongoClient(process.env.MONGODB_URI);
let usersCollection;
let selectionsCollection;

async function connectDB() {
  try {
  await client.connect();

const db = client.db("personal-powers");
usersCollection = db.collection("users");
selectionsCollection = db.collection("selections");

console.log("MongoDB connected successfully!");
  } catch (error) {
    console.error("MongoDB connection failed:", error);
  }
}

connectDB();

app.use(express.json());
app.use(cors());

app.get("/", (req, res) => {
  res.json({
    message: "Personal Powers Backend is running!"
  });
});

app.get("/api/powers/personal", (req, res) => {
  res.json(personalPowers);
});

app.get("/api/powers/personal/categories", (req, res) => {
  res.json(personalPowerCategories);
});

app.get("/api/powers/professional", (req, res) => {
  res.json(professionalPowers);
});
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "Name, email and password are required"
    });
  }

  const existingUser = await usersCollection.findOne({ email });

  if (existingUser) {
    return res.status(400).json({
      message: "User already exists"
    });
  }

  const newUser = {
    id: Date.now(),
    name,
    email,
    password: bcrypt.hashSync(password, 10)
  };

  await usersCollection.insertOne(newUser);

  res.status(201).json({
    message: "User registered successfully",
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email
    }
  });
});
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required"
    });
  }

  const user = await usersCollection.findOne({ email });

  if (!user) {
    return res.status(401).json({
      message: "Invalid email or password"
    });
  }

  const passwordMatch = bcrypt.compareSync(password, user.password);

  if (!passwordMatch) {
    return res.status(401).json({
      message: "Invalid email or password"
    });
  }

  res.json({
    message: "Login successful",
    user: {
      id: user.id,
      name: user.name,
      email: user.email
    }
  });
});
  
app.post("/api/selections", async (req, res) => {
  try {
    const { userId, selections } = req.body;

    if (!userId || !selections) {
      return res.status(400).json({
        message: "User ID and selections are required"
      });
    }

    await selectionsCollection.updateOne(
      { userId: Number(userId) },
      {
        $set: {
          selections: selections,
          updatedAt: new Date()
        },
        $setOnInsert: {
          createdAt: new Date()
        }
      },
      { upsert: true }
    );

    res.json({
      message: "Personal Powers selections updated successfully"
    });

  } catch (error) {
    console.error("Error saving selections:", error);

    res.status(500).json({
      message: "Failed to save selections"
    });
  }
});

app.get("/api/selections/:userId", async (req, res) => {
  try {
    const userId = Number(req.params.userId);

    const result = await selectionsCollection.findOne(
      { userId },
      { sort: { createdAt: -1 } }
    );

    if (!result) {
      return res.status(404).json({
        message: "No Personal Powers selections found"
      });
    }

    res.json(result);

  } catch (error) {
    console.error("Error getting selections:", error);

    res.status(500).json({
      message: "Failed to get selections"
    });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend server running on port ${PORT}`);
});
