"""Generates demo prescription + medicine-pack images (no real patient data)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).parent / "samples"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

# Ground-truth text, used only as a labelled demo fallback if OCR is unavailable.
TRUTH = {
    "prescription": [
        "Dr. A. Mehta  MBBS", "Rx",
        "1. Tab Paracetamol 500 mg  1-0-1  after food  x 5 days",
        "2. Tab Azithromycin 500 mg  1-0-0  after food  x 3 days",
        "3. Cap Pantoprazole 40 mg  1-0-0  before food  x 5 days",
        "4. Tab Cetirizine 10 mg  0-0-1  x 5 days",
    ],
    "pack_paracetamol": ["PARACETAMOL TABLETS IP", "500 mg"],
    "pack_pantoprazole": ["PANTOPRAZOLE GASTRO-RESISTANT", "40 mg"],
    "pack_cetirizine": ["CETIRIZINE TABLETS IP", "5 mg"],  # differs from Rx on purpose
}
PACK_BG = {"pack_paracetamol": "#cfe8ff", "pack_pantoprazole": "#ffe3b0", "pack_cetirizine": "#d8f5d0"}

def _f(path, size):
    try: return ImageFont.truetype(path, size)
    except OSError: return ImageFont.load_default()

def generate():
    OUT.mkdir(exist_ok=True)
    for sid, lines in TRUTH.items():
        p = OUT / f"{sid}.png"
        if p.exists(): continue
        if sid == "prescription":
            im = Image.new("RGB", (1400, 760), "white"); d = ImageDraw.Draw(im)
            y = 50
            for i, l in enumerate(lines):
                d.text((60, y), l, font=_f(BOLD if i == 0 else FONT, 38), fill="black"); y += 100 if i < 2 else 110
        else:
            im = Image.new("RGB", (1000, 520), PACK_BG[sid]); d = ImageDraw.Draw(im)
            d.text((50, 120), lines[0], font=_f(BOLD, 48), fill="black")
            d.text((50, 260), lines[1], font=_f(BOLD, 110), fill="black")
        im.save(p)

if __name__ == "__main__":
    generate()
