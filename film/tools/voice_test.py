"""Offline Mandarin scratch dialogue. Run with the local Xgram TTS environment."""
import argparse
import os
from pathlib import Path
import time
import wave
import numpy as np
import sherpa_onnx as so

parser = argparse.ArgumentParser()
parser.add_argument("--text", default="我到家了。你呢？到了给我回个消息。")
parser.add_argument("--sid", nargs="+", type=int, default=[28])
args = parser.parse_args()
base = Path(os.environ["LOCALAPPDATA"]) / "Xgram/tts/vits-icefall-zh-aishell3"
out = Path(__file__).resolve().parents[1] / "out/studio/voices"
out.mkdir(parents=True, exist_ok=True)
vits = so.OfflineTtsVitsModelConfig(model=str(base/"model.onnx"),
                                    tokens=str(base/"tokens.txt"), lexicon=str(base/"lexicon.txt"))
model = so.OfflineTtsModelConfig(vits=vits, num_threads=3, provider="cpu")
tts = so.OfflineTts(so.OfflineTtsConfig(model=model))
print("Speakers", tts.num_speakers)
for sid in args.sid:
    if not 0 <= sid < tts.num_speakers:
        raise ValueError(sid)
    start = time.perf_counter()
    audio = tts.generate(args.text, sid=sid)
    pcm = np.clip(np.asarray(audio.samples)*32767, -32768, 32767).astype("<i2")
    if not pcm.any():
        raise ValueError("Silent output")
    with wave.open(str(out/f"voice-{sid}.wav"), "wb") as f:
        f.setparams((1, 2, audio.sample_rate, 0, "NONE", ""))
        f.writeframes(pcm.tobytes())
    print(sid, round(len(pcm)/audio.sample_rate, 2), "seconds in", round(time.perf_counter()-start, 2))
