#!/usr/bin/env python3
import sys, json, re

# -------------------------
# IMPORT CHECK
# -------------------------
try:
    import fitz  # PyMuPDF
except Exception:
    print(json.dumps({"error": "fitz_missing", "details": "Install PyMuPDF"}))
    sys.exit(1)

# -------------------------
# HELPERS
# -------------------------
def clean_spaces(s: str) -> str:
    return re.sub(r"\s+", " ", s or "").strip()


def safe_float_list(raw):
    """
    Convert extracted lists into safe float arrays only.
    Prevents errors like spi: "semester 6"
    """
    if not raw:
        return []

    if isinstance(raw, str):
        raw = [raw]

    nums = []

    for r in raw:
        found = re.findall(r"\d+\.\d+", str(r))
        for v in found:
            try:
                nums.append(float(v))
            except:
                pass

    return nums


# -------------------------
# TEXT EXTRACTOR
# -------------------------
def extract_texts(pdf_path: str):
    doc = fitz.open(pdf_path)
    full = ""
    left = ""
    right = ""

    for page in doc:
        rect = page.rect
        full += page.get_text("text") + "\n"

        left_area = fitz.Rect(0, 0, rect.width / 2, rect.height * 0.90)
        right_area = fitz.Rect(rect.width / 2, 0, rect.width, rect.height * 0.90)

        left += page.get_text("text", clip=left_area) + "\n"
        right += page.get_text("text", clip=right_area) + "\n"

    return full, left, right


# -------------------------
# STUDENT INFO EXTRACTION
# -------------------------
def extract_student_info(text: str):
    t = clean_spaces(text)

    name = re.search(r"Name[:\s]+([A-Za-z ]+?)\s+Roll", t)
    roll = re.search(r"Roll\s*No\.?\s*[: ]\s*(\d+)", t)
    disc = re.search(r"Discipline[:\s]+([A-Za-z\s&]+?)\s+Year", t)

    return {
        "name": clean_spaces(name.group(1)) if name else "",
        "roll": clean_spaces(roll.group(1)) if roll else "",
        "discipline": clean_spaces(disc.group(1)) if disc else "",
    }


# -------------------------
# SPI / CPI Extraction (High Accuracy)
# -------------------------
def extract_spi_cpi(text):
    t = clean_spaces(text)

    # Find all SPI/CPI chunks
    spi_raw = re.findall(r"S\.?P\.?I\.?\s*[:\- ]\s*([0-9.\s]+)", t, flags=re.I)
    cpi_raw = re.findall(r"C\.?P\.?I\.?\s*[:\- ]\s*([0-9.\s]+)", t, flags=re.I)

    spi = safe_float_list(spi_raw)
    cpi = safe_float_list(cpi_raw)

    return spi, cpi


# -------------------------
# SEMESTER BLOCK DETECTION
# -------------------------
def get_semesters(left_text, right_text):
    patt = r"(Semester\s+[IVX]+.*?)(?=Semester\s+[IVX]+|\Z)"

    blocks = re.findall(patt, left_text, flags=re.S) + \
             re.findall(patt, right_text, flags=re.S)

    sems = {}

    for b in blocks:
        m = re.search(r"(Semester\s+[IVX]+)", b)
        if m:
            sems[m.group(1)] = b.strip()

    return sems


# -------------------------
# SUBJECT TABLE PARSER
# -------------------------
def extract_subjects(block):
    lines = [l.strip() for l in block.splitlines() if clean_spaces(l)]

    subjects = []
    pattern = re.compile(r"^([A-Z]{2,4}\d{2,4})")

    buffer = ""
    rows = []

    for ln in lines:
        if pattern.match(ln):
            if buffer:
                rows.append(buffer)
            buffer = ln
        else:
            buffer += " " + ln

    if buffer:
        rows.append(buffer)

    # Parse rows
    for row in rows:
        m = re.search(r"([A-Z]{2,4}\d{2,4})\s+(.+?)\s+(\d+)\s+([A-Z]+)$", row)
        if m:
            code, name, credit, grade = m.groups()
            subjects.append({
                "code": code,
                "name": clean_spaces(name),
                "credit": int(credit),
                "grade": grade
            })

    return subjects


# -------------------------
# MAIN PIPELINE
# -------------------------
def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "missing_pdf_path"}))
        return

    pdf = sys.argv[1]

    try:
        full, left, right = extract_texts(pdf)
    except Exception as e:
        print(json.dumps({"error": "extract_failed", "details": str(e)}))
        return

    student = extract_student_info(full)
    spi, cpi = extract_spi_cpi(full)

    # Safety: ensure spi/cpi always list
    if not isinstance(spi, list): spi = []
    if not isinstance(cpi, list): cpi = []

    semesters_raw = get_semesters(left, right)
    semesters = {k: extract_subjects(v) for k, v in semesters_raw.items()}

    out = {
        "name": student["name"],
        "roll": student["roll"],
        "discipline": student["discipline"],
        "spi": spi,
        "cpi": cpi,
        "semesters": semesters
    }

    print(json.dumps(out))


if __name__ == "__main__":
    main()
