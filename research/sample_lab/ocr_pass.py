"""一次性阅读辅助：按固定间隔抽帧并做本地 OCR，输出每条文本的可见时间。
只用于读样片剧情，不是分析工程。输出到 research/sample_lab/out/ocr/<video_id>_<interval>s.jsonl。

用法：python research/sample_lab/ocr_pass.py --id vd0bca0c442 --every 2
      python research/sample_lab/ocr_pass.py --series 空白占位 --episode 1 --every 2
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import cv2
from rapidocr_onnxruntime import RapidOCR

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from research.sample_lab.util import OUT_DIR, read_json  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", default="")
    ap.add_argument("--series", default="")
    ap.add_argument("--episode", type=int, default=0)
    ap.add_argument("--every", type=float, default=2.0)
    ap.add_argument("--width", type=int, default=1280, help="缩到该宽度再 OCR（0=原尺寸）")
    ap.add_argument("--threads", type=int, default=4, help="每个 OCR 进程的 intra-op 线程数")
    ap.add_argument("--skip-existing", action="store_true", help="输出文件已存在且非空则跳过")
    ap.add_argument("--out", default="")
    args = ap.parse_args()
    idx = read_json(OUT_DIR / "index.json")
    v = None
    if args.id:
        v = next((x for x in idx["videos"] if x["video_id"] == args.id), None)
    elif args.series:
        cand = [x for x in idx["videos"] if args.series in x["series"]]
        if args.episode:
            cand = [x for x in cand if x.get("episode") == args.episode]
        v = cand[0] if cand else None
    if not v:
        raise SystemExit("找不到视频")
    out = Path(args.out) if args.out else OUT_DIR / "ocr" / f"{v['video_id']}_{args.every}s.jsonl"
    if args.skip_existing and out.exists() and out.stat().st_size > 1000:
        print(f"skip existing {out.name}", flush=True)
        return
    out.parent.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(str(ROOT / v["source_path"]))
    fps = cap.get(cv2.CAP_PROP_FPS)
    step = max(1, int(round(fps * args.every)))
    # 方向分类关掉（桌面截图都是正向）；threads>0 时限每个 onnx 会话线程数
    if int(args.threads) > 0:
        import rapidocr_onnxruntime.utils as _ru
        _orig_so = _ru.SessionOptions
        def _so(_orig=_orig_so, _th=int(args.threads)):
            o = _orig()
            o.intra_op_num_threads = _th
            o.inter_op_num_threads = 1
            return o
        _ru.SessionOptions = _so
    eng = RapidOCR(use_angle_cls=False)
    i = 0
    t0 = time.perf_counter()
    with out.open("w", encoding="utf-8") as f:
        while True:
            ok = cap.grab()
            if not ok:
                break
            if i % step == 0:
                ok2, frame = cap.retrieve()
                if not ok2:
                    break
                if args.width and frame.shape[1] > args.width:
                    frame = cv2.resize(frame, (args.width, int(round(frame.shape[0] * args.width / frame.shape[1]))), interpolation=cv2.INTER_AREA)
                res, _ = eng(frame)
                lines = []
                for item in (res or []):
                    box, text, score = item[0], item[1], item[2]
                    try:
                        sc = float(score)
                    except Exception:
                        sc = 0.0
                    if len(text.strip()) >= 2 and sc >= 0.5:
                        ys = [p[1] for p in box]; xs = [p[0] for p in box]
                        lines.append({"text": text.strip(), "score": round(sc, 3), "x": int(min(xs)), "y": int(min(ys))})
                rec = {"t": round(i / fps, 2), "lines": lines}
                f.write(json.dumps(rec, ensure_ascii=False) + "\n"); f.flush()
                if (i // step) % 30 == 0:
                    print(f"t={i/fps:.0f}s lines={len(lines)} elapsed={time.perf_counter()-t0:.0f}s", flush=True)
            i += 1
    cap.release()
    print(f"done: {out} in {time.perf_counter()-t0:.0f}s", flush=True)


if __name__ == "__main__":
    main()
