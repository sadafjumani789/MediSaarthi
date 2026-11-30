"""OCR + parsing + matching. Never invents data: unknown names stay as read and are flagged."""
import json, os, re
from difflib import SequenceMatcher
from pathlib import Path
import cv2, numpy as np
try:
    import pytesseract
except ImportError:  # pragma: no cover
    pytesseract = None

MEDS = json.loads((Path(__file__).parent / "data" / "medicines.json").read_text(encoding="utf-8"))
LANG = os.getenv("OCR_LANG", "eng")

MEDICINE_NAMES = [
    (m["name"], [m["name"], *m.get("aliases", [])])
    for m in MEDS
]

STRENGTH = re.compile(r"(\d+(?:\.\d+)?)\s*(mg|mcg|µg|g|ml)\b", re.I)
FORM = re.compile(r"^(?:tab(?:let)?s?|cap(?:sule)?s?|syp|syrup|inj|drops?)\b\.?\s*", re.I)
NUM = re.compile(r"^\s*\d+\s*[\).:]\s*")
PATTERN = re.compile(r"\b([0-3])\s*[-–—+]\s*([0-3])\s*[-–—+]\s*([0-3])\b")
FREQ = {"OD": (1, 0, 0), "QD": (1, 0, 0), "BD": (1, 0, 1), "BID": (1, 0, 1),
        "TDS": (1, 1, 1), "TID": (1, 1, 1), "HS": (0, 0, 1)}


class OcrUnavailable(Exception):
    pass


def ratio(a, b):
    return SequenceMatcher(None, a.lower(), b.lower()).ratio()


def best_name(word, extra=()):
    best, score = None, 0.0

    word = word.strip().lower()

    for canonical, aliases in MEDICINE_NAMES:
        for alias in aliases:
            r = ratio(word, alias.lower())
            if r > score:
                best, score = canonical, r

    for name in extra:
        r = ratio(word, name.lower())
        if r > score:
            best, score = name, r

    if score < 0.85:
        return None, score

    return best, score

def ocr_lines(raw: bytes, psm: int = 6):
    """Return [(line_text, mean_confidence_0_100)]."""
    if pytesseract is None:
        raise OcrUnavailable()
    img = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("This file could not be read as an image.")
    h, w = img.shape[:2]
    scale = min(max(1800 / max(h, w), 0.5), 3)
    img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    gray = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), (3, 3), 0)
    prep = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 41, 12)
    try:
        d = pytesseract.image_to_data(prep, lang=LANG, config=f"--psm {psm}", output_type=pytesseract.Output.DICT)
    except pytesseract.TesseractNotFoundError:
        raise OcrUnavailable()
    lines = {}
    for i, t in enumerate(d["text"]):
        if t.strip() and float(d["conf"][i]) >= 0:
            key = (d["block_num"][i], d["par_num"][i], d["line_num"][i])
            lines.setdefault(key, []).append((t, float(d["conf"][i])))
    return [(" ".join(w for w, _ in ws), sum(c for _, c in ws) / len(ws)) for _, ws in sorted(lines.items())]


def _strength(text):
    m = STRENGTH.search(text)
    return f"{m.group(1)} {m.group(2).lower()}" if m else None


MEDICINE_START = re.compile(r"^\s*\d+\s*[).]\s*")

FORM_PREFIX = re.compile(
    r"^\s*(TAB(?:LET)?S?|TAS|CAP(?:SULE)?S?|SYP(?:RUP)?|INJ|DROPS?)"
    r"\s*[.,]?\s*",
    re.I
)

def extract_schedule(text):
    """Extract dose counts from time-based or 1-0-1 instructions."""
    pattern = [0, 0, 0]

    # Format such as 1-0-1 or 1+0+1
    numeric_match = re.search(
        r"\b([0-3])\s*[-–—+]\s*([0-3])\s*[-–—+]\s*([0-3])\b",
        text
    )
    if numeric_match:
        return [int(numeric_match.group(i)) for i in range(1, 4)]

    # Format such as 1 Morning, 1 Night
    checks = [
        (r"(\d+)\s*morning", 0),
        (r"(\d+)\s*(?:afternoon|noon)", 1),
        (r"(\d+)\s*(?:night|bedtime)", 2),
    ]

    found = False
    for expression, index in checks:
        match = re.search(expression, text, re.I)
        if match:
            pattern[index] = int(match.group(1))
            found = True

    return pattern if found else None


def extract_days(text):
    match = re.search(
        r"\b(\d+)\s*days?\b",
        text,
        re.I
    )
    return int(match.group(1)) if match else None


def extract_medicine_name(text):
    """Extract a known medicine name while preserving unknown OCR text."""
    cleaned = text.strip(" .,:;-")

    if not cleaned:
        return None, False

    for medicine in MEDS:
        candidates = [
            medicine["name"],
            *medicine.get("aliases", [])
        ]

        for candidate in candidates:
            pattern = r"^" + re.escape(candidate) + r"(?=$|[\s\d,;:()\-])"

            if re.match(pattern, cleaned, re.IGNORECASE):
                return medicine["name"], True

    return cleaned, False


def parse_prescription(lines):
    """Group numbered medicine entries and preserve uncertain OCR text."""

    groups = []
    current = None

    # Group continuation lines with their numbered medicine entry.
    for text, conf in lines:
        text = text.strip()

        if not text:
            continue

        
        if MEDICINE_START.match(text):
            if current:
                groups.append(current)
            current = {"lines": [text], "confidence": [conf]}

        elif current is not None:
            current["lines"].append(text)
            current["confidence"].append(conf)
            
        else:
            continue

    if current:
        groups.append(current)

    items = []

    for group in groups:
        raw_lines = group["lines"]
        raw = " ".join(raw_lines)

        first = MEDICINE_START.sub("", raw_lines[0]).strip()

        form_match = FORM_PREFIX.match(first)
        form = form_match.group(1).lower() if form_match else None

        medicine_text = first[form_match.end():].strip() if form_match else first
        medicine_text = medicine_text.lstrip(" .,:;-")

        # Remove clearly identifiable dosage and duration instructions
        name_text = re.sub(
            r"\b\d*\s*(?:morning|afternoon|night)\b",
            "",
            medicine_text,
            flags=re.I
        )

        name_text = re.sub(
            r"\b\d+\s*days?\b",
            "",
            name_text,
            flags=re.I
        )

        name_text = re.sub(
            r"\b(?:OD|QD|BD|BID|TDS|TID|HS|Q6H)\b",
            "",
            name_text,
            flags=re.I
        )

        # Remove standalone numeric dose counts, but preserve
        # medicine-name text and strength notation.
        name_text = re.sub(
            r"\s+\d+\s*$",
            "",
            name_text
        ).strip(" .,:;-")

        if not name_text:
            continue

        name, known = extract_medicine_name(name_text)

        if not name:
            continue

        pattern = extract_schedule(raw)
        days = extract_days(raw)
        strength = _strength(first)
        
        food = None

        if re.search(r"\bafter\s+food\b", raw, re.I):
            food = "after"
        elif re.search(r"\bbefore\s+food\b", raw, re.I):
            food = "before"
        elif re.search(r"\bempty\s+stomach\b", raw, re.I):
            food = "empty"

        confidence_values = group["confidence"]
        confidence = round(
            sum(confidence_values) / len(confidence_values) / 100,
            2
        )

        flags = []

        if not known:
            flags.append("unknown_name")

        if not pattern:
            flags.append("no_schedule")

        if not strength:
            flags.append("no_strength")

        if confidence < 0.75:
            flags.append("low_confidence")

        items.append({
            "id": f"rx{len(items) + 1}",
            "form": form,
            "name": name,
            "strength": strength,
            "pattern": pattern,
            "food": food,
            "days": days,
            "confidence": confidence,
            "flags": flags,
            "raw": raw
        })

    return items



def parse_package(lines, extra_names=()):
    text = " ".join(t for t, _ in lines)
    mean = (sum(c for _, c in lines) / len(lines) / 100) if lines else 0

    def normalize(value):
        return re.sub(r"[^\w]", "", value.lower(), flags=re.UNICODE)

    package_text = normalize(text)
    found = {}

    candidates = [
        (medicine["name"], [medicine["name"], *medicine.get("aliases", [])])
        for medicine in MEDS
    ]

    # Detect known medicine names and aliases.
    for canonical, aliases in candidates:
        for alias in aliases:
            normalized_alias = normalize(alias)

            if normalized_alias and normalized_alias in package_text:
                found[canonical] = {
                    "score": 1.0,
                    "strength": None
                }
                break

    # Detect names preserved from the prescription.
    for name in extra_names:
        normalized_name = normalize(name)

        if normalized_name and normalized_name in package_text:
            found.setdefault(name, {
                "score": 1.0,
                "strength": None
            })

    # Extract strength only when it is explicitly near the medicine name.
    strength_pattern = re.compile(
        r"\b(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|g|ml)\b",
        re.IGNORECASE
    )

    for name in found:
        normalized_name = normalize(name)

        for line, confidence in lines:
            normalized_line = normalize(line)

            if normalized_name not in normalized_line:
                continue

            match = strength_pattern.search(line)

            if match:
                found[name]["strength"] = (
                    f"{match.group(1)} {match.group(2).lower()}"
                )
                break

    return [
        {
            "name": name,
            "strength": details["strength"],
            "confidence": round(details["score"] * 0.6 + mean * 0.4, 2)
        }
        for name, details in found.items()
    ]

def to_mg(s):
    m = STRENGTH.search(s or "")
    if not m: return None
    return float(m.group(1)) * {"mg": 1, "g": 1000, "mcg": 0.001, "µg": 0.001, "ml": 1}[m.group(2).lower()]


def match(rx, packs):
    cands = [
        (p["id"], d)
        for p in packs
        for d in p.get("detected", [])
    ]

    def normalize(value):
        return re.sub(r"[^a-z0-9]", "", value.lower())

    def canonical_name(value):
        normalized = normalize(value)

        for medicine in MEDS:
            candidates = [
                medicine["name"],
                *medicine.get("aliases", [])
            ]

            if any(normalized == normalize(c) for c in candidates):
                return medicine["name"]

        return normalized

    used, results = set(), []

    for item in rx:
        best, br = None, 0.0
        rx_name = canonical_name(item["name"])

        for pid, d in cands:
            detected_name = canonical_name(d["name"])

            if rx_name == detected_name:
                r = 1.0
            else:
                r = ratio(rx_name, detected_name)

            if r > br:
                best, br = (pid, d), r

        if not best or br < 0.75:
            results.append({
                "id": item["id"],
                "status": "missing"
            })
            continue

        pid, d = best
        used.add((pid, d["name"]))

        a = to_mg(item.get("strength"))
        b = to_mg(d.get("strength"))

        if br < 0.9 or d["confidence"] < 0.7 or a is None or b is None:
            status = "uncertain"
        elif abs(a - b) > 1e-6:
            status = "dosage_mismatch"
        else:
            status = "matched"

        results.append({
            "id": item["id"],
            "status": status,
            "pack_id": pid,
            "pack_strength": d.get("strength")
        })

    extra = [
        {"pack_id": pid, "name": d["name"]}
        for pid, d in cands
        if (pid, d["name"]) not in used
    ]

    return {
        "results": results,
        "extra": extra
    }
