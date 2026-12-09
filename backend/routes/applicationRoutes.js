// backend/routes/applicationRoutes.js
const express = require("express");
const router = express.Router();
const verifyToken = require("../middleware/verifyToken");
const {
  createApplication,
  getMyApplications,
  getApplicationById,
  updateApplication,
  deleteApplication,
  exportMyData,
  searchApplications,
} = require("../controllers/applicationController");

router.post("/", verifyToken, createApplication);
router.get("/", verifyToken, getMyApplications);
router.get("/export", verifyToken, exportMyData);   // "/export" and "/search" must stay ABOVE "/:id"
router.get("/search", verifyToken, searchApplications);
router.get("/:id", verifyToken, getApplicationById);
router.patch("/:id", verifyToken, updateApplication);
router.delete("/:id", verifyToken, deleteApplication);

module.exports = router;
