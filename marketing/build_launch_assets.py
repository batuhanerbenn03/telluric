"""Build TELLURIC 1920x1080 editorial launch slides (Pillow) + synced 1080p LinkedIn video (ffmpeg)."""

from __future__ import annotations

import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(r"c:\Users\Batuhan\Desktop\KARİYER\telluric")
OUT = ROOT / "marketing"
DATA_DIR = ROOT / "data"
AUDIO_PATH = OUT / "telluric_voiceover_tr.mp3"
VIDEO_PATH = OUT / "telluric_linkedin_launch_1080p.mp4"

W, H = 1920, 1080

# Exact TELLURIC design tokens
BG = (9, 15, 14)
SURFACE_0 = (13, 21, 19)
SURFACE_1 = (17, 28, 25)
BORDER = (53, 74, 65)
BORDER_SOFT = (37, 54, 48)
TEXT = (243, 246, 238)
TEXT_SEC = (182, 195, 188)
TEXT_MUTED = (147, 166, 157)
LIME = (180, 247, 151)
CYAN = (118, 219, 212)
AMBER = (255, 183, 108)
LAND = (27, 46, 41)
COUNTRY_LINE = (59, 84, 74)


def load_font(size: int, bold: bool = False, mono: bool = False) -> ImageFont.FreeTypeFont:
    candidates = (
        [r"C:\Windows\Fonts\consolab.ttf", r"C:\Windows\Fonts\consola.ttf"]
        if mono and bold
        else [r"C:\Windows\Fonts\consola.ttf"]
        if mono
        else [r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"]
        if bold
        else [r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"]
    )
    for p in candidates:
        if Path(p).is_file():
            return ImageFont.truetype(p, size=size)
    return ImageFont.load_default()


def load_bg(name: str, darken: float = 0.45) -> Image.Image:
    p = OUT / name
    if p.is_file():
        img = Image.open(p).convert("RGB").resize((W, H), Image.Resampling.LANCZOS)
        overlay = Image.new("RGB", (W, H), BG)
        return Image.blend(img, overlay, darken)
    return Image.new("RGB", (W, H), BG)


def draw_brand_header(draw: ImageDraw.ImageDraw, tag: str) -> None:
    # Brand mark (inline vector version of §4.1 logo)
    cx, cy = 104, 78
    draw.ellipse((cx - 20, cy - 20, cx + 20, cy + 20), outline=LIME, width=2)
    pts = [
        (cx - 24, cy),
        (cx - 10, cy),
        (cx - 4, cy - 9),
        (cx + 3, cy + 10),
        (cx + 9, cy),
        (cx + 24, cy),
    ]
    draw.line(pts, fill=LIME, width=3, joint="curve")
    draw.ellipse((cx + 12, cy - 15, cx + 19, cy - 8), fill=LIME)

    draw.text((144, 62), "T E L L U R I C", font=load_font(26, bold=True), fill=TEXT)
    f_mono = load_font(18, mono=True)
    bbox = draw.textbbox((0, 0), tag, font=f_mono)
    tw = bbox[2] - bbox[0]
    draw.rounded_rectangle((W - 84 - tw - 28, 56, W - 84, 96), radius=6, fill=SURFACE_1, outline=BORDER)
    draw.text((W - 84 - tw - 14, 66), tag, font=f_mono, fill=LIME)
    draw.line((84, 122, W - 84, 122), fill=BORDER_SOFT, width=2)


def draw_footer(draw: ImageDraw.ImageDraw, idx: int, total: int, note: str) -> None:
    draw.line((84, H - 88, W - 84, H - 88), fill=BORDER_SOFT, width=1)
    draw.text((84, H - 64), note, font=load_font(18, mono=True), fill=TEXT_MUTED)
    step = f"{idx:02d} / {total:02d}"
    f = load_font(18, mono=True)
    bbox = draw.textbbox((0, 0), step, font=f)
    draw.text((W - 84 - (bbox[2] - bbox[0]), H - 64), step, font=f, fill=TEXT_SEC)


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        test = f"{cur} {w}".strip()
        if draw.textbbox((0, 0), test, font=font)[2] <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def load_real_world_and_events() -> tuple[dict | None, list[dict]]:
    manifest = json.loads((DATA_DIR / "provenance_manifest.json").read_text(encoding="utf-8"))
    snap = manifest["snapshot_id"]
    snap_dir = DATA_DIR / "verified" / snap
    world = None
    events: list[dict] = []
    p_world = snap_dir / "SRC-04.geojson"
    p_cat = snap_dir / "SRC-01.geojson"
    if p_world.is_file():
        world = json.loads(p_world.read_text(encoding="utf-8"))
    if p_cat.is_file():
        cat = json.loads(p_cat.read_text(encoding="utf-8"))
        for feat in cat.get("features", []):
            coords = feat.get("geometry", {}).get("coordinates", [])
            props = feat.get("properties", {})
            if len(coords) >= 2 and props.get("mag") is not None:
                events.append({"lon": float(coords[0]), "lat": float(coords[1]), "mag": float(props["mag"])})
    return world, events


def draw_real_map(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    world: dict | None,
    events: list[dict],
    accent: tuple[int, int, int] = LIME,
) -> None:
    x0, y0, x1, y1 = box
    mw, mh = x1 - x0, y1 - y0
    draw.rounded_rectangle(box, radius=14, fill=SURFACE_0, outline=BORDER, width=2)

    def proj(lon: float, lat: float) -> tuple[float, float]:
        px = x0 + 18 + (mw - 36) * ((lon + 180.0) / 360.0)
        py = y0 + 18 + (mh - 36) * ((90.0 - max(-85.0, min(85.0, lat))) / 170.0)
        return px, py

    # Subtle graticule
    for lon in range(-150, 180, 30):
        ax, ay = proj(lon, 85)
        bx, by = proj(lon, -85)
        draw.line((ax, ay, bx, by), fill=(32, 49, 43), width=1)
    for lat in range(-60, 90, 30):
        ax, ay = proj(-180, lat)
        bx, by = proj(180, lat)
        draw.line((ax, ay, bx, by), fill=(32, 49, 43), width=1)

    if world:
        for feat in world.get("features", []):
            geom = feat.get("geometry", {})
            gtype = geom.get("type")
            coords = geom.get("coordinates", [])
            polys = [coords] if gtype == "Polygon" else coords if gtype == "MultiPolygon" else []
            for poly in polys:
                if not poly:
                    continue
                ring = poly[0]
                if len(ring) >= 3:
                    pts = [proj(float(c[0]), float(c[1])) for c in ring]
                    draw.polygon(pts, fill=LAND, outline=COUNTRY_LINE)

    # Real USGS events
    for ev in events:
        px, py = proj(ev["lon"], ev["lat"])
        r = max(2.5, min(9.5, (ev["mag"] - 4.0) * 2.5))
        draw.ellipse((px - r, py - r, px + r, py + r), fill=accent)

    # İzmir focus diamond
    ix, iy = proj(27.1428, 38.4237)
    d = 9
    draw.polygon([(ix, iy - d), (ix + d, iy), (ix, iy + d), (ix - d, iy)], fill=AMBER, outline=TEXT)


def build_slides() -> list[Path]:
    OUT.mkdir(parents=True, exist_ok=True)
    world, events = load_real_world_and_events()
    slide_paths: list[Path] = []

    # ---- SLIDE 1: HERO ----
    img = load_bg("bg_hero.png", darken=0.42)
    d = ImageDraw.Draw(img)
    draw_brand_header(d, "OPEN-SCIENCE GEOAI LAB")

    d.text((84, 210), "KÜRESEL SİSMİK ZEKÂ LABORATUVARI", font=load_font(22, mono=True), fill=LIME)
    title_lines = ["Depremleri tahmin", "edemeyiz. Ama gerçek", "veriden öğreniriz."]
    y = 266
    for i, line in enumerate(title_lines):
        d.text((84, y), line, font=load_font(68, bold=True), fill=TEXT if i != 2 else LIME)
        y += 84

    sub = "488 gerçek USGS kaydıyla kümeleme, küresel olasılık öğrenme ve sensör optimizasyonu. Sıfır GPU, sıfır API anahtarı, SHA-256 doğrulamalı."
    sy = 556
    for line in wrap_text(d, sub, load_font(29), 820):
        d.text((84, sy), line, font=load_font(29), fill=TEXT_SEC)
        sy += 44

    # Real mini stat bar
    stats = [("488", "Gerçek USGS kaydı"), ("5,9×", "Daha isabetli (ORBIT)"), ("7 / 58", "Test yakalama (APERTURE)")]
    sx = 84
    for val, lbl in stats:
        d.rounded_rectangle((sx, 770, sx + 260, 892), radius=10, fill=SURFACE_1, outline=BORDER, width=2)
        d.text((sx + 24, 792), val, font=load_font(44, bold=True, mono=True), fill=LIME)
        d.text((sx + 24, 848), lbl, font=load_font(19), fill=TEXT_SEC)
        sx += 282

    # Right live mini map
    draw_real_map(d, (1010, 260, W - 84, 740), world, events, accent=LIME)
    d.text((1034, 760), "SRC-01 · USGS M4.5+ Aylık Canlı Katalog · Natural Earth 110m", font=load_font(17, mono=True), fill=TEXT_MUTED)
    draw_footer(d, 1, 5, "TELLURIC · Python 3.14 + NumPy · Native Canvas/SVG · %100 Doğrulanabilir Kaynak")
    p1 = OUT / "slide_01_hero.png"
    img.save(p1)
    slide_paths.append(p1)

    # ---- SLIDE 2: STRATA ----
    img = load_bg("bg_hero.png", darken=0.72)
    d = ImageDraw.Draw(img)
    draw_brand_header(d, "01 / STRATA · KÜMELEME")
    d.text((84, 185), "01 · STRATA", font=load_font(24, mono=True), fill=LIME)
    d.text((84, 232), "Hangi depremler aynı aileden?", font=load_font(62, bold=True), fill=TEXT)
    d.text((84, 318), "Deterministik küresel ST-DBSCAN · 100 km · 48 saat · en az 4 kayıt", font=load_font(24, mono=True), fill=TEXT_SEC)

    draw_real_map(d, (84, 390, 1140, 880), world, events, accent=LIME)

    # Right stat cards
    cards = [
        ("6", "Ana küme bulundu", "432 ayrı grup oluşturuldu", LIME),
        ("29", "En büyük küme (C0003)", "Max M 7,4 · Süre 90,5 saat", CYAN),
        ("426", "Tekil deprem", "Silinmez, bağımsız grup kalır", AMBER),
    ]
    cy = 390
    for big, title, note, col in cards:
        d.rounded_rectangle((1190, cy, W - 84, cy + 146), radius=12, fill=SURFACE_1, outline=BORDER, width=2)
        d.rectangle((1190, cy, 1196, cy + 146), fill=col)
        d.text((1222, cy + 18), big, font=load_font(56, bold=True, mono=True), fill=col)
        d.text((1222, cy + 84), title, font=load_font(24, bold=True), fill=TEXT)
        d.text((1222, cy + 114), note, font=load_font(19), fill=TEXT_MUTED)
        cy += 172

    draw_footer(d, 2, 5, "SRC-01 · SRC-11 · SRC-12 · SRC-13 · Haversine Küresel Mesafe")
    p2 = OUT / "slide_02_strata.png"
    img.save(p2)
    slide_paths.append(p2)

    # ---- SLIDE 3: ORBIT ----
    img = load_bg("bg_orbit.png", darken=0.58)
    d = ImageDraw.Draw(img)
    draw_brand_header(d, "02 / ORBIT · MODEL SINAVI")
    d.text((84, 185), "02 · ORBIT", font=load_font(24, mono=True), fill=CYAN)
    d.text((84, 232), "Geçmiş veri, son 5 günü açıklıyor mu?", font=load_font(60, bold=True), fill=TEXT)
    d.text((84, 316), "von Mises–Fisher Küresel Yoğunluk · 18 gün eğitim / 5 gün doğrulama / 5 gün test", font=load_font(23, mono=True), fill=TEXT_SEC)

    # Visual comparison bars
    panel = (84, 405, W - 84, 860)
    d.rounded_rectangle(panel, radius=14, fill=SURFACE_1, outline=BORDER, width=2)

    bars = [
        ("Kör / Rastgele Tahmin (Referans)", 1.0, "1,0×  (0,00 nats)", TEXT_MUTED),
        ("ORBIT · Düzeltilen 89 Kayıt Hariç", 5.1, "5,1×  (+1,630 nats)", AMBER),
        ("ORBIT · Tüm Kayıtlar (58 Test Depremi)", 5.9, "5,9×  (+1,768 nats)", CYAN),
    ]
    by = 468
    max_bar = 960
    for lbl, val, readout, col in bars:
        d.text((134, by), lbl, font=load_font(26, bold=True), fill=TEXT)
        bw = int((val / 6.5) * max_bar)
        d.rounded_rectangle((134, by + 44, 134 + max_bar, by + 84), radius=8, fill=SURFACE_0, outline=BORDER_SOFT)
        d.rounded_rectangle((134, by + 44, 134 + bw, by + 84), radius=8, fill=col)
        d.text((134 + max_bar + 34, by + 47), readout, font=load_font(28, bold=True, mono=True), fill=col)
        by += 126

    draw_footer(d, 3, 5, "SRC-14 · SRC-18 · SRC-19 · SRC-20 · Bu bir deprem tahmini değildir")
    p3 = OUT / "slide_03_orbit.png"
    img.save(p3)
    slide_paths.append(p3)

    # ---- SLIDE 4: APERTURE ----
    img = load_bg("bg_orbit.png", darken=0.68)
    d = ImageDraw.Draw(img)
    draw_brand_header(d, "03 / APERTURE · OPTİMİZASYON")
    d.text((84, 185), "03 · APERTURE", font=load_font(24, mono=True), fill=AMBER)
    d.text((84, 232), "Sadece 8 sensörle nereyi görmeliyiz?", font=load_font(60, bold=True), fill=TEXT)
    d.text((84, 316), "Bit-maskeli Maksimum Kapsama · K = 8 pencere · r = 250 km", font=load_font(24, mono=True), fill=TEXT_SEC)

    # Side-by-side comparison cards
    d.rounded_rectangle((84, 410, 930, 860), radius=14, fill=SURFACE_1, outline=AMBER, width=2)
    d.text((134, 456), "BASİT YOĞUNLUK YÖNTEMİ", font=load_font(22, mono=True), fill=AMBER)
    d.text((134, 515), "%0,0", font=load_font(120, bold=True, mono=True), fill=AMBER)
    d.text((134, 670), "Test: 0 / 58 yeni deprem yakalandı", font=load_font(28, bold=True), fill=TEXT)
    d.text((134, 720), "Eğitim: 14 / 354 grup (%4,0)", font=load_font(24), fill=TEXT_SEC)
    d.text((134, 768), "Pencereler aynı yoğun bölgede üst üste biner.", font=load_font(22), fill=TEXT_MUTED)

    d.rounded_rectangle((990, 410, W - 84, 860), radius=14, fill=SURFACE_1, outline=LIME, width=3)
    d.text((1040, 456), "APERTURE · AÇGÖZLÜ OPTİMİZASYON", font=load_font(22, mono=True), fill=LIME)
    d.text((1040, 515), "%12,1", font=load_font(120, bold=True, mono=True), fill=LIME)
    d.text((1040, 670), "Test: 7 / 58 yeni deprem yakalandı", font=load_font(28, bold=True), fill=TEXT)
    d.text((1040, 720), "Eğitim: 84 / 354 grup (%23,7)", font=load_font(24), fill=TEXT_SEC)
    d.text((1040, 768), "Teorik yaklaşım garantisi: (1 − 1/e) ≈ %63,2", font=load_font(22), fill=TEXT_MUTED)

    draw_footer(d, 4, 5, "SRC-01 · SRC-11 · SRC-21 · Gerçek Uydu Görev Planı Değildir")
    p4 = OUT / "slide_04_aperture.png"
    img.save(p4)
    slide_paths.append(p4)

    # ---- SLIDE 5: CTA / PROVENANCE ----
    img = load_bg("bg_hero.png", darken=0.58)
    d = ImageDraw.Draw(img)
    draw_brand_header(d, "AÇIK BİLİM · DOĞRULANABİLİR")
    d.text((84, 210), "TELLURIC V1.0", font=load_font(24, mono=True), fill=LIME)
    d.text((84, 260), "Her sayının arkasında", font=load_font(70, bold=True), fill=TEXT)
    d.text((84, 344), "SHA-256 kanıtı var.", font=load_font(70, bold=True), fill=LIME)

    bullets = [
        ("27 / 28 Kaynak", "Canlı HTTP 200 doğrulamalı (SRC-15 PDF 404 dürüstçe işaretli)"),
        ("0 API Anahtarı", "Python 3.14 + NumPy + Native Canvas 2D / SVG / MathML"),
        ("58 / 58 Test", "Matematiksel değişmezler ve kaynak bütünlüğü geçti"),
        ("Tek Komut", "python server.py → http://127.0.0.1:8780"),
    ]
    by = 480
    for head, desc in bullets:
        d.rounded_rectangle((84, by, W - 84, by + 76), radius=10, fill=SURFACE_1, outline=BORDER, width=1)
        d.rectangle((84, by, 92, by + 76), fill=LIME)
        d.text((120, by + 20), head, font=load_font(28, bold=True, mono=True), fill=LIME)
        d.text((460, by + 23), desc, font=load_font(26), fill=TEXT_SEC)
        by += 96

    draw_footer(d, 5, 5, "İzmir, Türkiye · GeoAI · Earth Observation · Open Science")
    p5 = OUT / "slide_05_cta.png"
    img.save(p5)
    slide_paths.append(p5)

    print(f"OK: Built {len(slide_paths)} slides.")
    return slide_paths


def build_video(slides: list[Path]) -> None:
    if not AUDIO_PATH.is_file():
        print("ERROR: Audio file missing:", AUDIO_PATH)
        return
    dur_raw = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(AUDIO_PATH),
        ],
        text=True,
    ).strip()
    total_dur = float(dur_raw)
    fade = 0.8
    # 5 slides summing cleanly with 4 crossfades to total_dur + 0.6s tail
    target = total_dur + 0.6
    seg = (target + fade * (len(slides) - 1)) / len(slides)

    inputs: list[str] = []
    for s in slides:
        inputs.extend(["-loop", "1", "-t", f"{seg:.3f}", "-i", str(s)])
    inputs.extend(["-i", str(AUDIO_PATH)])

    # Build xfade chain
    fc_parts: list[str] = []
    for i in range(len(slides)):
        fc_parts.append(f"[{i}:v]scale=1920:1080,fps=30,format=yuv420p[v{i}]")
    prev = "v0"
    offset = seg - fade
    for i in range(1, len(slides)):
        out_label = f"xf{i}"
        fc_parts.append(
            f"[{prev}][v{i}]xfade=transition=fade:duration={fade}:offset={offset:.3f}[{out_label}]"
        )
        prev = out_label
        offset += seg - fade

    filter_complex = ";".join(fc_parts)
    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", f"[{prev}]",
        "-map", f"{len(slides)}:a",
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "20",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        "-shortest",
        str(VIDEO_PATH),
    ]
    subprocess.run(cmd, check=True)
    size_mb = VIDEO_PATH.stat().st_size / (1024 * 1024)
    print(f"OK: Built {VIDEO_PATH} ({size_mb:.2f} MB, {total_dur:.2f}s audio)")


if __name__ == "__main__":
    s = build_slides()
    build_video(s)
