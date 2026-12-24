"""Local XP audio pack shared by the preview server and the final mixer."""
from studio_paths import FILM

ROOT = FILM / "assets_audio_src/xp/local/effects"
SYSTEM = {
    "boot": "Startup", "shutdown": "Shutdown", "login": "Logon Sound",
    "lock": "Logoff Sound", "alert": "Notify", "balloon": "Balloon", "error": "Error",
    "recycle": "Recycle", "start": "Start",
}
NAMES = {*SYSTEM, "message", "heavy", "fan", *(f"key{n}" for n in range(6)),
         *(f"click{n}" for n in range(3))}
CREDIT = ("Broken Fan Loop — dklon, CC BY 3.0\n"
          "https://opengameart.org/content/broken-fan-loop\n"
          "https://creativecommons.org/licenses/by/3.0/\n"
          "经 cheeryeee/millennium-desktop-video 选取，转单声道、调整音量、循环和淡入淡出。\n")


def path(name):
    return ROOT / (name + ".wav") if name in NAMES else None


def available():
    return all(path(name).is_file() for name in NAMES)
