"""Replace Sevval voice with Irem (Voice 5) for Series 02 — zero jitter, zero subtitles, zero hum."""

from __future__ import annotations

import sys
from pathlib import Path

SERIES = Path(r"c:\Users\Batuhan\Desktop\KARİYER\telluric\marketing\series")
BASE = Path(r"c:\Users\Batuhan\Desktop\KARİYER\telluric\marketing")
V5 = BASE / "v5"
sys.path.insert(0, str(SERIES))

from build_series import load_env, render_video, tts  # noqa: E402


def main() -> int:
    env = load_env(Path(r"c:\Users\Batuhan\Desktop\KARİYER\.env"))
    api_key = env["ELEVENLABS_API_KEY"]
    voice_id = env["ELEVENLABS_VOICE_ID_5"]  # İrem — Kadın (Haber Spikeri Netliği)

    out_dir = SERIES / "telluric_series_02_optimizasyon_irem"
    out_dir.mkdir(parents=True, exist_ok=True)

    beats = [
        (SERIES / "s2_opt_hook.png", "Bütçen sınırlıysa en kalabalık noktaya yatırım yapmak bazen sıfır kazandırır."),
        (BASE / "slide_02_strata.png", "Çünkü aynı yerdeki sarsıntılar birbirinin üstüne biner. Önce altı ana kümeyi ayırdık."),
        (V5 / "v5_card_03_shock.png", "Sonra sadece sekiz gözlem penceresi koyduk. Basit yöntem sıfır yeni deprem yakaladı."),
        (BASE / "slide_04_aperture.png", "Doğru optimizasyon ise yedi yeni depremi yakaladı. Aradaki fark bütçe değil, doğru algoritma."),
        (BASE / "v3_slide_05_cta.png", "Bu yaklaşım sadece depremde değil, her kaynak planlama probleminde çalışır. Tellurik."),
    ]

    slides, vos = [], []
    for i, (sp, text) in enumerate(beats):
        mp3 = out_dir / f"b{i + 1}.mp3"
        tts(api_key, voice_id, text, mp3, stability=0.48, style=0.22)
        slides.append(sp)
        vos.append(mp3)

    render_video(SERIES / "telluric_series_02_optimizasyon_irem.mp4", slides, vos)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
