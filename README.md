# MediSaarthi: multilingual, voice-first prescription companion

Scan a prescription, scan the medicines you bought, see what matches, and hear the plan in English, Hindi, Gujarati or Marathi. Runs fully offline: **no paid APIs, no API keys, no real patient data.**

## Run it

```bash
cp .env.example .env
docker compose up --build
```
Open **http://localhost:8080** (first build takes a few minutes: it installs Tesseract).

Voice input needs Chrome or Edge, and `localhost` or HTTPS. Spoken output for Gujarati and Marathi depends on the voices installed on the device; the app tells the user when none is available and shows the text instead.

### Without Docker
```bash
# backend (needs Tesseract: apt install tesseract-ocr)
cd backend && pip install -r requirements.txt && python app.py      # :5000
# frontend
cd frontend && npm install && npm run dev                           # :5173, proxies /api
```

## 2-minute demo script
1. Pick **ગુજરાતી** (or any language).
2. **Scan your prescription → Use sample.** Real OCR reads 4 medicines.
3. Confirm the rows (anything low-confidence is flagged and needs your tick).
4. **Scan medicines → Use sample** on the three packs.
5. Result: Paracetamol ✔, Pantoprazole ✔, **Azithromycin missing**, **Cetirizine 5 mg bought vs 10 mg prescribed**: flagged, never silently accepted.
6. **My guide → Read all aloud** (sun/noon/moon dose dial + spoken plan).
7. Tap the **Ask** mic: "Which medicine should I take after breakfast?" in your language.
8. **Reminders → Play a test reminder.**

## Architecture
```
frontend/  React + Vite, one component per screen, speech hooks (Web Speech API)
backend/   Flask REST API
  ocr.py        OpenCV preprocessing → Tesseract → parsing → fuzzy matching
  i18n.py       explanations + Q&A in en/hi/gu/mr, built from confirmed data only
  app.py        routes, upload validation, SQLite (prescriptions, dose log)
  make_samples.py  generates demo prescription + pack images at build time
```
| Endpoint | Purpose |
|---|---|
| `POST /api/prescription/scan` | image → medicines, schedule, confidence, flags |
| `POST /api/medicines/scan` | pack photo → detected names + strength |
| `POST /api/match` | prescription vs packs → matched / dosage_mismatch / uncertain / missing / unprescribed |
| `POST /api/explain` | structured items → spoken-ready text in chosen language |
| `POST /api/ask` | spoken/typed question → answer from confirmed prescription |
| `GET/POST /api/doses` | daily "taken" tracking in SQLite |

## Safety by design (section 3F of the brief)
- Names are only auto-corrected when fuzzy-match ≥ 0.85 against the medicine list; otherwise the raw text is kept and flagged.
- Every extracted row is labelled *Read by scanner* until the user confirms it; flagged rows cannot be confirmed without an explicit check.
- Similar-looking names never become a match: ≥ 0.9 name similarity **and** equal strength are required for ✔, anything else is *uncertain* or *dosage mismatch* and tells the user to ask a pharmacist.
- Matching uses OCR'd names and strengths, not pack colour.
- The assistant only answers from confirmed data; unknown questions and missed doses are redirected to a pharmacist or doctor.
- If Tesseract is unavailable, built-in sample images fall back to labelled demo text ("Demo mode"); user uploads never do.

## Known limits (prototype)
- Handwriting accuracy with Tesseract is low; such rows will be flagged for manual correction.
- Medicine list is a small sample (`backend/data/medicines.json`). Add names there, plus native-script aliases for voice queries.
- Reminders speak only while the page is open (browser limitation); add a service worker or push for production.
- Not a medical device; does not replace a pharmacist or doctor.
