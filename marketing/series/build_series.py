"""Build 3 distinct, zero-jitter, zero-subtitle, zero-hum TELLURIC LinkedIn series videos (2 female + 1 male)."""

from __future__ import annotations

import json
import subprocess
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BASE = Path(r"c:\Users\Batuhan\Desktop\KARİYER\telluric\marketing")
V5 = BASE / "v5"
SERIES = BASE / "series"
ENV_PATH = Path(r"c:\Users\Batuhan\Desktop\KARİYER\.env")

W, H = 1920, 1080
FADE = 0.42

BG = (9, 15, 14)
SURFACE_1 = (17, 28, 25)
BORDER = (53, 74, 65)
TEXT = (243, 246, 238)
TEXT_SEC = (182, 195, 188)
LIME = (180, 247, 151)
CYAN = (118, 219, 212)
AMBER = (255, 183, 108)


def load_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8-sig", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def load_font(size: int, bold: bool = False, mono: bool = False) -> ImageFont.FreeTypeFont:
    cands = (
        [r"C:\Windows\Fonts\consolab.ttf", r"C:\Windows\Fonts\consola.ttf"]
        if mono
        else [r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"]
        if bold
        else [r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"]
    )
    for p in cands:
        if Path(p).is_file():
            return ImageFont.truetype(p, size=size)
    return ImageFont.load_default()


def draw_centered(d: ImageDraw.ImageDraw, text: str, y: int, font: ImageFont.FreeTypeFont, color: tuple[int, int, int]) -> None:
    tw = d.textbbox((0, 0), text, font=font)[2]
    d.text(((W - tw) // 2, y), text, font=font, fill=color)


def make_card(filename: str, eyebrow: str, lines: list[tuple[str, tuple[int, int, int]]], footer: str, accent: tuple[int, int, int]) -> Path:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.line((180, 140, W - 180, 140), fill=BORDER, width=2)
    draw_centered(d, eyebrow, 88, load_font(24, mono=True), accent)
    start_y = 330 if len(lines) == 3 else 370
    for idx, (txt, col) in enumerate(lines):
        draw_centered(d, txt, start_y + idx * 116, load_font(86, bold=True), col)
    draw_centered(d, footer, 770, load_font(30), TEXT_SEC)
    out = SERIES / filename
    img.save(out)
    return out


def probe_duration(path: Path) -> float:
    return float(
        subprocess.check_output(
            [
                "ffprobe", "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                str(path),
            ],
            text=True,
        ).strip()
    )


def tts(api_key: str, voice_id: str, text: str, out_path: Path, stability: float, style: float) -> None:
    if out_path.is_file():
        return
    payload = {
        "text": text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": stability,
            "similarity_boost": 0.82,
            "style": style,
            "use_speaker_boost": True,
        },
    }
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={"xi-api-key": api_key, "Content-Type": "application/json", "Accept": "audio/mpeg"},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        out_path.write_bytes(r.read())
    print(f"OK VO: {out_path.name}")


def render_video(out_mp4: Path, slide_paths: list[Path], vo_paths: list[Path]) -> None:
    durations, cue_times = [], []
    t = 0.0
    for i, vp in enumerate(vo_paths):
        vd = probe_duration(vp)
        sd = vd + 0.25 + (FADE if i < len(vo_paths) - 1 else 0.9)
        durations.append(sd)
        cue_times.append(t)
        t += sd - FADE
    total = t + FADE

    inputs: list[str] = []
    for sp, dur in zip(slide_paths, durations):
        inputs.extend(["-loop", "1", "-t", f"{dur:.3f}", "-i", str(sp)])
    for vp in vo_paths:
        inputs.extend(["-i", str(vp)])

    n = len(slide_paths)
    fc = [f"[{i}:v]scale=1920:1080,fps=30,format=yuv420p[v{i}]" for i in range(n)]
    prev = "v0"
    off = durations[0] - FADE
    for i in range(1, n):
        out_v = f"xv{i}"
        fc.append(f"[{prev}][v{i}]xfade=transition=fade:duration={FADE}:offset={off:.3f}[{out_v}]")
        prev = out_v
        off += durations[i] - FADE

    vl = []
    for i in range(n):
        ms = int(round((cue_times[i] + 0.12) * 1000))
        fc.append(f"[{n + i}:a]adelay={ms}|{ms}[a{i}]")
        vl.append(f"[a{i}]")
    fc.append(
        "".join(vl)
        + f"amix=inputs={n}:normalize=0,highpass=f=85,lowpass=f=13000,loudnorm=I=-16:TP=-1.5:LRA=9[aout]"
    )

    subprocess.run(
        [
            "ffmpeg", "-y", *inputs,
            "-filter_complex", ";".join(fc),
            "-map", f"[{prev}]", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-movflags", "+faststart",
            "-t", f"{total:.3f}", str(out_mp4),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"OK VIDEO: {out_mp4.name} ({out_mp4.stat().st_size / 1048576:.2f} MB, {total:.2f}s)")


def main() -> int:
    SERIES.mkdir(parents=True, exist_ok=True)
    env = load_env(ENV_PATH)
    api_key = env["ELEVENLABS_API_KEY"]

    # Build bespoke hook & contrast cards for the 3 distinct angles
    c_bias_hook = make_card(
        "s1_bias_hook.png",
        "MAKİNE ÖĞRENMESİ  ·  GERÇEKLİK TESTİ",
        [("Modelin gerçekten", TEXT), ("zeki mi, yoksa", CYAN), ("kopya mı çekiyor?", TEXT)],
        "Katalog güncellemeleri skoru nasıl şişirir?",
        CYAN,
    )
    c_bias_delta = make_card(
        "s1_bias_delta.png",
        "REVİZYON DUYARLILIK TESTİ  ·  89 KAYIT",
        [("5,9×  →  5,1×", AMBER), ("Aradaki fark", TEXT), ("veri yanlılığıdır.", LIME)],
        "Dürüst değerlendirme · TELLURIC",
        AMBER,
    )
    c_opt_hook = make_card(
        "s2_opt_hook.png",
        "KAYNAK PLANLAMA  ·  OPTİMİZASYON",
        [("En kalabalık yere", TEXT), ("yatırım yapmak neden", AMBER), ("sıfır kazandırır?", TEXT)],
        "8 sensörle küresel kapsama deneyi",
        AMBER,
    )
    c_career_hook = make_card(
        "s3_career_hook.png",
        "ŞEHİR PLANLAMADAN  ·  GEOAI MÜHENDİSLİĞİNE",
        [("İmar planlarının", TEXT), ("ötesinde bir", LIME), ("problem seçtim.", TEXT)],
        "İzmir'den küresel ölçekte açık bilim",
        LIME,
    )
    c_career_bridge = make_card(
        "s3_career_bridge.png",
        "TEK SİSTEM  ·  ÜÇ YETKİNLİK",
        [("Kümeleme  ·  Olasılık", CYAN), ("Optimizasyon", LIME), ("Tekrarlanabilir Bilim", TEXT)],
        "STRATA  →  ORBIT  →  APERTURE",
        LIME,
    )

    jobs = [
        {
            "name": "telluric_series_01_veri_tuzagi_irem",
            "voice_id": env["ELEVENLABS_VOICE_ID_5"],  # İrem (Kadın - Haber spikeri netliği)
            "stability": 0.48,
            "style": 0.24,
            "beats": [
                (c_bias_hook, "Bir yapay zekâ modeli gerçekten başarılı mı, yoksa farkında olmadan kopya mı çekiyor?"),
                (BASE / "v3_slide_01_hero.png", "Tellurik üzerinde bunu gerçek deprem verileriyle test ettik."),
                (BASE / "slide_03_orbit.png", "Geçmiş kayıtlar, son beş günün elli sekiz yeni depremini beş virgül dokuz kat daha iyi açıkladı."),
                (c_bias_delta, "Ama test başladıktan sonra güncellenen seksen dokuz kaydı çıkarınca, puan beş virgül bire indi."),
                (BASE / "v3_slide_05_cta.png", "Gerçek mühendislik sadece yüksek puan almak değil, o puanın nedenini sorgulamaktır."),
            ],
        },
        {
            "name": "telluric_series_02_optimizasyon_sevval",
            "voice_id": env["ELEVENLABS_VOICE_ID_6"],  # Şevval Kılınç (Kadın - Enerjik & Türkçe)
            "stability": 0.40,
            "style": 0.34,
            "beats": [
                (c_opt_hook, "Bütçen sınırlıysa en kalabalık noktaya yatırım yapmak bazen sıfır kazandırır!"),
                (BASE / "slide_02_strata.png", "Çünkü aynı yerdeki sarsıntılar birbirinin üstüne biner. Önce altı ana kümeyi ayırdık."),
                (V5 / "v5_card_03_shock.png", "Sonra sadece sekiz gözlem penceresi koyduk. Basit yöntem sıfır yeni deprem yakaladı."),
                (BASE / "slide_04_aperture.png", "Doğru optimizasyon ise yedi yeni depremi yakaladı! Aradaki fark bütçe değil, doğru algoritma."),
                (BASE / "v3_slide_05_cta.png", "Bu yaklaşım sadece depremde değil, her kaynak planlama probleminde çalışır. Tellurik."),
            ],
        },
        {
            "name": "telluric_series_03_plancidan_geoai_fatih",
            "voice_id": env["ELEVENLABS_VOICE_ID_3"],  # Fatih Yıldırım (Erkek - Net & Kurumsal)
            "stability": 0.45,
            "style": 0.25,
            "beats": [
                (c_career_hook, "Şehir ve bölge planlama okurken, imar çizimlerinin ötesinde küresel bir problem seçtim."),
                (BASE / "v3_slide_01_hero.png", "Dünyanın gerçek sismik kataloğunu alıp uçtan uca doğrulanabilir bir araştırma sistemine dönüştürdüm."),
                (c_career_bridge, "Bu sistem üç temel yetkinliği birleştiriyor: kümeleme, olasılıksal modelleme ve optimizasyon."),
                (BASE / "slide_03_orbit.png", "Modeli geleceğe dair hiç görmediği gerçek kayıtlarla test edip, her metriğin kaynağını kayıt altına aldım."),
                (BASE / "v3_slide_05_cta.png", "Mekânsal düşünceyi yapay zekâyla birleştiriyorum. Tellurik üzerine görüşlerinizi bekliyorum."),
            ],
        },
    ]

    for job in jobs:
        jdir = SERIES / job["name"]
        jdir.mkdir(parents=True, exist_ok=True)
        slides, vos = [], []
        for idx, (slide_path, text) in enumerate(job["beats"]):
            mp3 = jdir / f"b{idx + 1}.mp3"
            tts(api_key, job["voice_id"], text, mp3, job["stability"], job["style"])
            slides.append(slide_path)
            vos.append(mp3)
        render_video(SERIES / f"{job['name']}.mp4", slides, vos)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
