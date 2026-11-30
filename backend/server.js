// backend/server.js
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const profileRoutes = require("./routes/profileRoutes");
const applicationRoutes = require("./routes/applicationRoutes");

const app = express();

app.use(cors());
// CV snapshot (photo as base64) is sent with every application.
// Firestore docs are capped at ~1 MiB, applicationController rejects anything bigger with a clear message.
app.use(express.json({ limit: "3mb" }));

app.get("/", (req, res) => {
  res.send("Resume Builder API is running ✅");
});

// Tiny, DB-free endpoint for uptime pingers (UptimeRobot / cron-job.org) that keep a sleeping host awake.
app.get("/health", (req, res) => {
  res.status(200).send("ok");
});

app.use("/api/profiles", profileRoutes);
app.use("/api/applications", applicationRoutes);

// body bigger than the limit -> friendly JSON instead of an HTML error page
app.use((err, req, res, next) => {
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({ message: "Data is too large. Please use a smaller photo." });
  }
  next(err);
});

// The first Firestore call has to open its connection (~1-3 s). Do that now, at boot, so the first
// real request after a cold start is not slower than the next ones. (1 cheap read, result ignored.)
const { db } = require("./config/firebaseAdmin");
const warmUp = () => db.collection("profiles").limit(1).select().get().catch(() => {});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  warmUp();
});
