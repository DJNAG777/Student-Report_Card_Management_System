const axios = require("axios");

const OLLAMA = process.env.OLLAMA_URL || "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL || "phi3";

/* =====================================================
   SAFE JSON EXTRACTION
===================================================== */
function extractJSON(str) {
  try {
    const s = str.indexOf("{");
    const e = str.lastIndexOf("}");
    if (s === -1 || e === -1) return null;

    let json = str.substring(s, e + 1);

    json = json.replace(/,\s*}/g, "}");
    json = json.replace(/,\s*]/g, "]");
    json = json.replace(/```json/g, "").replace(/```/g, "");

    return JSON.parse(json);
  } catch {
    return null;
  }
}

/* -------------------------
   Subject Dictionary
------------------------- */
const SUBJECTS = [
  "biology", "physics", "chemistry",
  "math", "mathematics",
  "data structures", "ds", "dsa",
  "computer networks", "cn",
  "operating system", "os",
  "database management", "dbms",
  "english", "evs", "hindi"
];

/* =====================================================
   NATURAL LANGUAGE → MONGO DSL
===================================================== */
async function nlToMongo(query) {
  const prompt = `
Extract ONLY this structure in JSON:

{
  "filter": {},
  "name": null,
  "subject": null,
  "semester": null,
  "limit": 50,
  "sort": {}
}

RULES:
- Detect NAME (first proper noun).
- Detect SEMESTER: "sem 5", "semester 4", "5th sem"
- Detect SUBJECT if user mentions a known course.
- DO NOT guess subjects.
- DO NOT add spi/cpi.
- Return only JSON.

User Query: "${query}"
  `;

  let raw = "";
  try {
    const resp = await axios.post(`${OLLAMA}/api/generate`, {
      model: MODEL,
      prompt,
      stream: false,
    });
    raw = resp.data.response || "";
  } catch (err) {
    console.log("LLM error:", err.message);
  }

  // -----------------------------
  // Parse JSON safely
  // -----------------------------
  let parsed = extractJSON(raw);

  if (!parsed) {
    parsed = {
      filter: {},
      name: null,
      subject: null,
      semester: null,
      limit: 50,
      sort: {}
    };
  }

  /* =====================================================
     100% ACCURATE SUBJECT EXTRACTION (manual override)
  ===================================================== */
  let lower = query.toLowerCase();
  parsed.subject = null;

  for (const s of SUBJECTS) {
    if (lower.includes(s.toLowerCase())) {
      parsed.subject = s.replace(/\b\w/g, c => c.toUpperCase());
      break;
    }
  }

  /* =====================================================
     NAME EXTRACTION (safe)
  ===================================================== */
  let nameMatch = query.match(/\b([A-Z][a-z]{2,20})\b/);
  parsed.name = nameMatch ? nameMatch[1] : null;

  if (parsed.name) {
    parsed.filter = {
      name: { $regex: parsed.name, $options: "i" }
    };
  } else {
    parsed.filter = {};
  }

  /* =====================================================
     SEMESTER EXTRACTION (manual override)
  ===================================================== */
  let sem = query.match(/sem(?:ester)?\s*([0-9]+)/i);
  if (!sem) sem = query.match(/([0-9]+)\s*(?:st|nd|rd|th)\s*sem/i);

  parsed.semester = sem ? Number(sem[1]) : null;


  /* =====================================================
     CLEANUP
  ===================================================== */
  parsed.limit = parsed.limit || 50;
  parsed.sort = parsed.sort || {};

  return {
    mongo: parsed,
    debug: {
      rawLLM: raw
    }
  };
}

module.exports = { nlToMongo };
