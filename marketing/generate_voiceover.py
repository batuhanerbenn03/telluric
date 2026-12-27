"""Generate TELLURIC Turkish launch voiceover via ElevenLabs API using .env keys (never logs secrets)."""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from pathlib import Path

ENV_PATH = Path(r"c:\Users\Batuhan\Desktop\KARİYER\.env")
OUT_PATH = Path(r"c:\Users\Batuhan\Desktop\KARİYER\telluric\marketing\telluric_voiceover_tr.mp3")

SCRIPT_TR = (
    "Depremleri tahmin edemeyiz. Ama gerçekleşen gerçek veriden çok şey öğrenebiliriz. "
    "Karşınızda TELLURIC: küresel sismik zekâ laboratuvarı. "
    "Ücretsiz ve doğrulanmış dört yüz seksen sekiz gerçek USGS deprem kaydıyla, sıfır ekran kartı ve sıfır API anahtarıyla çalışır. "
    "STRATA, birbirine yakın depremleri altı kümeye ayırır. "
    "ORBIT, geçmiş verinin son beş günün elli sekiz yeni depremini rastgele tahmine göre beş nokta dokuz kat daha isabetli açıkladığını ölçer. "
    "Ve APERTURE, yalnızca sekiz sensör penceresiyle basit yöntemin sıfır yakaladığı yerde yedi yeni depremi yakalar. "
    "Her sayının arkasında doğrulanabilir kaynak ve SHA-256 imzası var. "
    "TELLURIC. Gezegeni gözlemle, örüntüleri öğren, bir sonraki gözlemi optimize et."
)


def load_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8-sig", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def main() -> int:
    env = load_env(ENV_PATH)
    api_key = env.get("ELEVENLABS_API_KEY", "")
    voice_id = env.get("ELEVENLABS_VOICE_ID", "")
    if not api_key or not voice_id:
        print("ERROR: Missing ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID in .env")
        return 1

    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
    payload = {
        "text": SCRIPT_TR,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": 0.48,
            "similarity_boost": 0.78,
            "style": 0.25,
            "use_speaker_boost": True,
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
    )
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            audio = resp.read()
            OUT_PATH.write_bytes(audio)
            print(f"OK: Saved {OUT_PATH} ({len(audio):,} bytes, HTTP {resp.status})")
            return 0
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:400]
        print(f"ERROR: ElevenLabs HTTP {exc.code}: {body}")
        return 1
    except Exception as exc:
        print(f"ERROR: {type(exc).__name__}: {exc}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
