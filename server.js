const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

// ⭐ THIS SERVES FRONTEND
app.use(express.static(path.join(__dirname, "public")));

// MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/ewaste_db")
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.log(err));

// Schemas
const CitizenSchema = new mongoose.Schema({
    name: String,
    phone: String,
    address: String,
    email: String,
    createdAt: { type: Date, default: Date.now }
});

const Citizen = mongoose.model("citizens", CitizenSchema);

// API
app.post("/api/citizen/register", async (req, res) => {
    await new Citizen(req.body).save();
    res.json({ message: "Citizen saved" });
});

// Server
app.listen(5000, () => {
    console.log("Server running at http://localhost:5000");
});
