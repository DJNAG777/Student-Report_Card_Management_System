const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

const GradeCard = require("../models/GradeCard");
const auth = require("../middleware/auth");

const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
});

const upload = multer({ storage });

router.post("/pdf", auth, upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "PDF file missing" });

    console.log("📄 Saved PDF:", req.file.path);

    const PYTHON = process.platform === "win32" ? "python" : "python3";

    const py = spawn(PYTHON, [
      path.join(__dirname, "..", "..", "python_ocr", "ocr_extract.py"),
      req.file.path,
    ]);

    let out = "";
    let err = "";

    py.stdout.on("data", (d) => (out += d.toString()));
    py.stderr.on("data", (d) => (err += d.toString()));

    py.on("close", async (code) => {
      if (code !== 0 || !out.trim()) {
        console.log("❌ OCR Error:", err);
        return res.status(500).json({ error: "OCR failed", details: err });
      }

      try {
        const parsed = JSON.parse(out);

        parsed.pdfPath = "/uploads/" + path.basename(req.file.path);
        parsed.uploadedBy = req.user.id;

        await GradeCard.updateOne(
          { roll: parsed.roll },
          { $set: parsed },
          { upsert: true }
        );

        console.log("✅ OCR parsed and saved:", parsed.roll);

        return res.json({ ok: true, parsed });
      } catch (e) {
        console.log("❌ Failed to parse OCR output:", out);
        return res.status(500).json({ error: "Invalid OCR JSON output" });
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Upload server error" });
  }
});

module.exports = router;
