import datetime, json, os, sqlite3, uuid
from io import BytesIO
from gtts import gTTS
from flask import Flask, jsonify, request, send_from_directory, send_file
import i18n, ocr
from make_samples import OUT as SAMPLES_DIR, TRUTH, generate

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024
DB = os.getenv("DB_PATH", "data/medisaarthi.db")
ALLOWED = {"image/png", "image/jpeg", "image/webp"}
generate()


class ApiError(Exception):
    def __init__(self, msg, code=400):
        self.msg, self.code = msg, code


@app.errorhandler(ApiError)
def _api_err(e):
    return jsonify(error=e.msg), e.code


@app.errorhandler(413)
def _too_big(_):
    return jsonify(error="Image is too large. Please upload a photo under 10 MB."), 413


def db():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    return con


with db() as con:
    con.execute("CREATE TABLE IF NOT EXISTS prescriptions(id TEXT PRIMARY KEY, created TEXT, items TEXT)")
    con.execute("CREATE TABLE IF NOT EXISTS doses(day TEXT, med TEXT, slot TEXT, PRIMARY KEY(day, med, slot))")


def read_upload():
    f = request.files.get("file")
    if not f:
        raise ApiError("No image received. Choose a photo and try again.")
    if f.mimetype not in ALLOWED:
        raise ApiError("Unsupported file type. Please use a JPG, PNG or WebP image.", 415)
    return f.read()


def run_ocr(raw, psm, sample):
    """Real OCR first. Labelled demo fallback only for built-in sample images."""
    try:
        return ocr.ocr_lines(raw, psm), False
    except ocr.OcrUnavailable:
        if sample in TRUTH:
            return [(l, 70.0) for l in TRUTH[sample]], True
        raise ApiError("The OCR engine is not available on this server.", 503)
    except ValueError as e:
        raise ApiError(str(e), 422)


@app.get("/api/health")
def health():
    return jsonify(status="ok", ocr=ocr.pytesseract is not None)


@app.get("/api/samples")
def samples():
    labels = {"pack_paracetamol": "Paracetamol pack", "pack_pantoprazole": "Pantoprazole pack", "pack_cetirizine": "Cetirizine pack"}
    return jsonify(prescription={"id": "prescription", "url": "/api/samples/prescription.png"},
                   packs=[{"id": k, "label": v, "url": f"/api/samples/{k}.png"} for k, v in labels.items()])


@app.get("/api/samples/<name>")
def sample_file(name):
    return send_from_directory(SAMPLES_DIR, name)


@app.post("/api/prescription/scan")
def scan_prescription():
    raw, sample = read_upload(), request.form.get("sample")
    lines, demo = run_ocr(raw, 6, sample)
    items = ocr.parse_prescription(lines)
    if not items and sample in TRUTH and not demo:
        lines, demo = [(l, 70.0) for l in TRUTH[sample]], True
        items = ocr.parse_prescription(lines)
    return jsonify(items=items, demo=demo, lines=[l for l, _ in lines])


@app.post("/api/medicines/scan")
def scan_medicine():
    raw, sample = read_upload(), request.form.get("sample")
    extra = [n for n in request.form.get("names", "").split(",") if n]
    lines, demo = run_ocr(raw, 11, sample)
    detected = ocr.parse_package(lines, extra)
    if not detected and sample in TRUTH and not demo:
        lines, demo = [(l, 70.0) for l in TRUTH[sample]], True
        detected = ocr.parse_package(lines, extra)
    return jsonify(
    detected=detected,
    demo=demo,
    ocr_text=[line for line, confidence in lines]
)


@app.post("/api/match")
def match():
    b = request.get_json(force=True)
    return jsonify(ocr.match(b.get("prescription", []), b.get("packs", [])))


@app.post("/api/explain")
def explain():
    b = request.get_json(force=True)
    return jsonify(i18n.explain(b.get("items", []), b.get("lang", "en")))


@app.post("/api/speech")
def generate_speech():
    b = request.get_json(force=True)
    text = str(b.get("text", "")).strip()
    lang = b.get("lang", "")

    language_codes = {
        "gu": "gu",
        "hi": "hi",
        "mr": "mr"
    }

    if not text:
        raise ApiError("No text provided for speech.")

    if len(text) > 3000:
        raise ApiError("Speech text is too long.")

    if lang not in language_codes:
        raise ApiError("Unsupported speech language.")

    try:
        audio = BytesIO()
        gTTS(
            text=text,
            lang=language_codes[lang],
            slow=False
        ).write_to_fp(audio)

        audio.seek(0)

        return send_file(
            audio,
            mimetype="audio/mpeg",
            download_name="medisaarthi.mp3"
        )

    except Exception:
        raise ApiError(
            "Speech generation failed. Please check your internet connection.",
            503
        )


@app.post("/api/ask")
def ask():
    b = request.get_json(force=True)
    return jsonify(answer=i18n.ask(b.get("question", ""), b.get("items", []), b.get("lang", "en")))


@app.post("/api/prescription/save")
def save_rx():
    rid = uuid.uuid4().hex[:10]
    with db() as con:
        con.execute("INSERT INTO prescriptions VALUES(?,?,?)",
                    (rid, datetime.datetime.utcnow().isoformat(), json.dumps(request.get_json(force=True).get("items", []))))
    return jsonify(id=rid)


@app.get("/api/doses")
def get_doses():
    day = request.args.get("day") or datetime.date.today().isoformat()
    with db() as con:
        rows = con.execute("SELECT med, slot FROM doses WHERE day=?", (day,)).fetchall()
    return jsonify(done=[f"{r['med']}|{r['slot']}" for r in rows])


@app.post("/api/doses")
def set_dose():
    b = request.get_json(force=True)
    with db() as con:
        if b.get("done"):
            con.execute("INSERT OR IGNORE INTO doses VALUES(?,?,?)", (b["day"], b["med"], b["slot"]))
        else:
            con.execute("DELETE FROM doses WHERE day=? AND med=? AND slot=?", (b["day"], b["med"], b["slot"]))
    return jsonify(ok=True)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
