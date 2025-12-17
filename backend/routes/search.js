// backend/routes/search.js
const express = require("express");
const router = express.Router();
const GradeCard = require("../models/GradeCard");
const auth = require("../middleware/auth");

/* -------------------------
   HELPERS
------------------------- */

function norm(s) {
  return (s || "").trim().toLowerCase();
}

/* ---- Extract Roll Number ---- */
function extractRoll(text) {
  if (!text) return null;
  const m = text.match(/\b(\d{6,8})\b/);
  return m ? m[1] : null;
}

/* ---- Extract Batch ---- */
function extractBatch(text) {
  if (!text) return null;
  const year4 = text.match(/\b(20[0-9]{2})\b/);
  return year4 ? year4[1] : null;
}

/* ---- Branch Mapping ---- */
const BRANCH_MAP = {
  CSE: ["computer science engineering", "computer science", "computer engineering", "cse"],
  ECE: ["electronics", "communication", "electronic communication", "ece"],
  ME: ["mechanical", "me"],
  CE: ["civil", "ce"],
  EE: ["electrical", "electrical engineering", "ee"]
};

function extractBranch(text) {
  if (!text) return null;
  const t = text.toLowerCase();
  for (const [key, arr] of Object.entries(BRANCH_MAP)) {
    for (const phrase of arr) {
      const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp("\\b" + esc + "\\b", "i").test(t)) return key;
    }
  }
  return null;
}

/* ---- Extract Subject ---- */
async function getAllSubjects() {
  const sample = await GradeCard.findOne().lean();
  if (!sample) return [];
  const subjects = [];

  for (const semKey of Object.keys(sample.semesters || {})) {
    for (const s of sample.semesters[semKey] || []) {
      if (s && s.name) subjects.push(s.name.trim());
    }
  }

  return [...new Set(subjects)];
}

function detectSubject(qLower, list) {
  const sorted = [...list].sort((a, b) => b.length - a.length);
  for (const s of sorted) {
    if (qLower.includes(s.toLowerCase())) return s;
  }
  return null;
}

/* ---- Extract Subject Code ---- */
function extractCourseCode(text) {
  const m = text.match(/\b[A-Z]{2,4}\d{3}\b/);
  return m ? m[0].toUpperCase() : null;
}

/* ---- Extract Semester ---- */
function extractSemester(text) {
  if (!text) return null;
  let m = text.match(/\bsem(?:ester)?\s*(\d{1,2})\b/i);
  if (!m) m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)\s+semester\b/i);
  return m ? Number(m[1]) : null;
}

/* ---- Extract Numeric Conditions (CPI/SPI > < >= <=) ---- */
function extractNumericCond(text) {
  const t = text.toLowerCase();

  // Simple numeric operators
  let m = t.match(/\b(cpi|spi)\b\s*(>=|<=|>|<|=)\s*(\d+(\.\d+)?)/i);
  if (m) {
    return { field: m[1].toLowerCase(), op: m[2], value: Number(m[3]) };
  }

  // English patterns
  m = t.match(/\b(cpi|spi)\b.*?(greater than|more than|above)\s*(\d+(\.\d+)?)/i);
  if (m) return { field: m[1].toLowerCase(), op: ">", value: Number(m[3]) };

  m = t.match(/\b(cpi|spi)\b.*?(less than|below|under)\s*(\d+(\.\d+)?)/i);
  if (m) return { field: m[1].toLowerCase(), op: "<", value: Number(m[3]) };

  m = t.match(/\b(cpi|spi)\b.*?(equal to|equals)\s*(\d+(\.\d+)?)/i);
  if (m) return { field: m[1].toLowerCase(), op: "=", value: Number(m[3]) };

  return null;
}

/* ---- Compare Numbers ---- */
function compareNumeric(a, op, b) {
  switch (op) {
    case ">": return a > b;
    case "<": return a < b;
    case ">=": return a >= b;
    case "<=": return a <= b;
    case "=":
    case "==": return a === b;
    default: return false;
  }
}

/* ---- BLOCK WORDS to avoid false name detection ---- */
const BLOCK_WORDS = [
  "computer", "science", "engineering", "branch", "student",
  "students", "list", "give", "batch", "year", "all", "of",
  "department", "whose", "cpi", "spi", "more", "greater",
  "less", "below", "under", "is", "than"
];

/* ---- Name extractor with block-word cleaning ---- */
function extractProperName(originalText, cleanedLower) {
  const words = originalText.split(/\s+/);

  for (const w of words) {
    if (/^[A-Z][a-z]{2,20}$/.test(w)) {
      if (!BLOCK_WORDS.includes(w.toLowerCase())) {
        if (cleanedLower.includes(w.toLowerCase())) {
          return w;
        }
      }
    }
  }
  return null;
}

/* -------------------------
   MAIN SEARCH ROUTE
------------------------- */
router.post("/nl", auth, async (req, res) => {
  try {
    const q = (req.body.text || "").trim();
    if (!q) return res.json({ error: "Query required" });

    const qLower = q.toLowerCase();

    // Extract parts
    let rollNo = extractRoll(q);
    let extractedBatch = extractBatch(q);
    let extractedBranch = extractBranch(q);
    let extractedCode = extractCourseCode(q);
    let extractedSemester = extractSemester(q);
    let numericCond = extractNumericCond(q);

    const subjectList = await getAllSubjects();
    let extractedSubject = detectSubject(qLower, subjectList);

    // Clean lowercase version for name extraction
    let lower = qLower;
    for (const w of BLOCK_WORDS) {
      const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      lower = lower.replace(new RegExp("\\b" + esc + "\\b", "ig"), " ");
    }

    // Extract actual name from ORIGINAL TEXT
    let extractedName = extractProperName(q, lower);

    /* ---------- DEBUG ---------- */
    console.log("\n===== 🔍 FINAL DEBUG =====");
    console.log("Query:", q);
    console.log("Roll:", rollNo);
    console.log("Name:", extractedName);
    console.log("Batch:", extractedBatch);
    console.log("Branch:", extractedBranch);
    console.log("Subject:", extractedSubject);
    console.log("Code:", extractedCode);
    console.log("Semester:", extractedSemester);
    console.log("NumericCond:", numericCond);
    console.log("=================================\n");

    /* ======================================================
       BUILD FILTER
    ======================================================= */
    let gcFilter = {};

    // Roll number has highest priority
    if (rollNo) {
      gcFilter.roll = rollNo;
      extractedName = null;
      extractedBatch = null;
      extractedBranch = null;
    } else {
      // Filter by batch
      if (extractedBatch) {
        const yy = extractedBatch.slice(-2);
        gcFilter.roll = { $regex: "^" + yy };
      }

      // Filter by branch
      if (extractedBranch) {
        const fullName = {
          CSE: "Computer Science and Engineering",
          ECE: "Electronics and Communication Engineering",
          ME: "Mechanical Engineering",
          CE: "Civil Engineering",
          EE: "Electrical Engineering"
        }[extractedBranch];
        gcFilter.discipline = { $regex: fullName, $options: "i" };
      }

      // Filter by name
      if (extractedName) {
        gcFilter.name = { $regex: "^" + extractedName, $options: "i" };
      }
    }

    /* ======================================================
       DB QUERY
    ======================================================= */
    const cards = await GradeCard.find(gcFilter).lean();
    const results = [];

    for (const stu of cards) {
      // strict name validation
      if (extractedName && !new RegExp(extractedName, "i").test(stu.name)) continue;

      const out = {
        name: stu.name,
        roll: stu.roll,
        pdfPath: stu.pdfPath
      };

      /* ---- Subject filter ---- */
      if (extractedSubject || extractedCode) {
        let found = null;

        for (const semKey of Object.keys(stu.semesters || {})) {
          for (const sub of stu.semesters[semKey] || []) {
            if (!sub) continue;

            const matchSub =
              extractedSubject && norm(sub.name) === norm(extractedSubject);

            const matchCode =
              extractedCode &&
              sub.code &&
              sub.code.toUpperCase() === extractedCode.toUpperCase();

            if (matchSub || matchCode) {
              found = { ...sub, semester: semKey };
              break;
            }
          }
          if (found) break;
        }

        if (!found) continue;
        out.subjectResult = found;
      }

      /* ---- Semester SPI/CPI ---- */
      if (extractedSemester) {
        const idx = extractedSemester - 1;
        out.requestedSPI = stu.spi?.[idx] ?? null;
        out.requestedCPI = stu.cpi?.[idx] ?? null;
      }

      /* ---- Numeric Condition (CPI/SPI > < >= etc.) ---- */
      if (numericCond) {
        let pass = false;

        if (numericCond.field === "cpi") {
          const lastCPI = stu.cpi?.[stu.cpi.length - 1];
          if (lastCPI !== undefined && compareNumeric(lastCPI, numericCond.op, numericCond.value)) {
            pass = true;
          }
        }

        if (numericCond.field === "spi") {
          for (const spi of stu.spi || []) {
            if (compareNumeric(spi, numericCond.op, numericCond.value)) {
              pass = true;
              break;
            }
          }
        }

        if (!pass) continue;
      }

      results.push(out);
    }

    return res.json({
      ok: true,
      count: results.length,
      results
    });

  } catch (err) {
    console.log("Search error:", err);
    return res.status(500).json({ error: "search failed" });
  }
});

module.exports = router;
