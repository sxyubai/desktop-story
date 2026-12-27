"""Local auditions for 报平安 01. Run in the chosen model's own environment."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
from time import perf_counter
import wave

import numpy as np

FILM = Path(__file__).resolve().parents[1]
CACHE = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "Xgram/tts"
OUT = FILM / "out/studio/ping-voice/raw"
LINES = {
    "dad": "黄豆黄豆，躲进鞋口。",
    "off": "老许，关了。",
    "fm": "接下来请听天气预报。今天夜间到明天白天，多云转阴，局部地区有阵雨。偏南风二到三级。",
}
STYLE = {
    "dad": "一个三十多岁的爸爸，正在逗八岁女儿，带着笑意轻轻哼唱一小句有旋律的童谣。两个黄豆唱出同样的节拍，鞋口自然收住。声音温暖，松弛，像在家里唱给孩子一个人听。",
    "off": "普通成年男性，隔着两步叫老熟人关一下设备。随口轻声催一句，干脆、平常，别拖长。",
    "fm": "普通话女播音员在电台里播本地天气预报，语调清晰平稳，语速中等，播报自然连贯。",
}


def initialize(args):
    if args.model == "sherpa":
        import sherpa_onnx as so
        root = CACHE / "vits-icefall-zh-aishell3"
        config = so.OfflineTtsVitsModelConfig(
            model=str(root / "model.onnx"), tokens=str(root / "tokens.txt"),
            lexicon=str(root / "lexicon.txt"))
        model = so.OfflineTts(so.OfflineTtsConfig(
            model=so.OfflineTtsModelConfig(vits=config, num_threads=3, provider="cpu")))
        names = (root / "speakers.txt").read_text(encoding="utf8").splitlines()

        def infer(speaker, text, style):
            sid = int(speaker)
            if not 0 <= sid < len(names):
                raise ValueError(speaker)
            audio = model.generate(text, sid=sid, speed=1 / args.length)
            return audio.samples, audio.sample_rate, names[sid]

        return "cpu", infer

    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    import torch
    torch.set_num_threads(4)
    device = ("cuda" if torch.cuda.is_available() else "cpu") if args.device == "auto" else args.device
    if args.model == "bert":
        root = CACHE / "BertVITS2pp"
        sys.path.insert(0, str(root))
        from wrappers import BertVITS2ppInference
        model = BertVITS2ppInference(checkpoint_path=root / "outputs/aishell3.pt",
                                   bert_model_path=root / "pretrained/ModernBERT-CJE-large",
                                   device=device)

        def infer(speaker, text, style):
            torch.manual_seed(args.seed)
            sid = model.resolve_speaker(speaker)
            y, sr = model.synthesize(text, speaker_id=sid, language="chinese",
                                     noise_scale=args.noise, length_scale=args.length,
                                     noise_scale_w=0.55, sdp_ratio=0.38, clause_pause=0.12)
            return y.squeeze().numpy(), sr, model.speakers.get(str(sid), str(sid))

    else:
        from qwen_tts import Qwen3TTSModel
        root = CACHE / "Qwen3-TTS-12Hz-1.7B-CustomVoice"
        model = Qwen3TTSModel.from_pretrained(
            str(root), device_map=device,
            dtype=torch.bfloat16 if device == "cuda" else torch.float32,
            attn_implementation="sdpa", local_files_only=True)

        def infer(speaker, text, style):
            torch.manual_seed(args.seed)
            result, sr = model.generate_custom_voice(
                text=text, language="Chinese", speaker=speaker, instruct=style,
                max_new_tokens=384 if len(text) > 16 else 120,
                temperature=args.temperature, top_p=0.95)
            return result[0], sr, speaker

    return device, infer


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("model", choices=["sherpa", "bert", "qwen"])
    p.add_argument("part", choices=LINES)
    p.add_argument("speakers", nargs="+")
    p.add_argument("--seed", type=int, default=417)
    p.add_argument("--length", type=float, default=1.)
    p.add_argument("--noise", type=float, default=.5)
    p.add_argument("--temperature", type=float, default=.78)
    p.add_argument("--device", choices=["auto", "cpu", "cuda"], default="auto")
    p.add_argument("--style", help="Override Qwen performance direction")
    args = p.parse_args()
    if args.length <= 0 or args.noise < 0 or not 0 < args.temperature <= 2:
        p.error("Invalid synthesis settings")
    text = LINES[args.part]
    style = (args.style or STYLE[args.part]) if args.model == "qwen" else ""
    start = perf_counter()
    device, infer = initialize(args)
    print(f"{args.model} {device}, load {perf_counter() - start:.2f} s", flush=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for speaker in args.speakers:
        if not speaker.replace("_", "").isalnum():
            p.error(f"Invalid speaker name {speaker!r}")
        t = perf_counter()
        samples, sr, name = infer(speaker, text, style)
        elapsed = perf_counter() - t
        y = np.asarray(samples, dtype=float).reshape(-1)
        if not np.isfinite(y).all() or len(y) < sr * .28 or abs(y).max() < .001:
            raise ValueError("Empty or invalid synthesis")
        pcm = np.rint(y / max(1., abs(y).max()) * 32760).astype("<i2")
        params = dict(model=args.model, device=device, speaker=speaker, name=name,
                      text=text, style=style, seed=args.seed if args.model != "sherpa" else None,
                      length=args.length if args.model != "qwen" else None,
                      noise=args.noise if args.model == "bert" else None,
                      temperature=args.temperature if args.model == "qwen" else None)
        tag = hashlib.sha256(json.dumps(params, sort_keys=True).encode()).hexdigest()[:8]
        path = OUT / f"{args.model}-{args.part}-{speaker}-{tag}.wav"
        with wave.open(str(path), "wb") as f:
            f.setparams((1, 2, sr, 0, "NONE", ""))
            f.writeframes(pcm.tobytes())
        params.update(sample_rate=sr, seconds=round(len(pcm)/sr, 4),
                      inference_seconds=round(elapsed, 4), sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        path.with_suffix(".json").write_text(json.dumps(params, ensure_ascii=False, indent=2), encoding="utf8")
        print(f"{path.name} {name} {sr} Hz, {len(pcm)/sr:.2f} s in {elapsed:.2f} s", flush=True)


if __name__ == "__main__":
    main()
