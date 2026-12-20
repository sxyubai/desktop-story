"""仅监听 127.0.0.1 的本地服务：
- 读报告 out/index.html、关键帧 out/frames/**
- 按白名单（index.json 里的 video_id）以 Range 读原视频（/media/<video_id>）
- POST /api/marks 把人工标记写入 out/manual_marks.jsonl
- POST /api/marks/delete 删除标记；POST /api/state 写 out/selections.json
不提供任意文件路径读取。
"""
from __future__ import annotations

import json
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

from .util import OUT_DIR, ensure_out, read_json, read_jsonl, write_json, write_jsonl, append_jsonl

MIME = {".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
        ".json": "application/json; charset=utf-8", ".mp4": "video/mp4", ".md": "text/markdown; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8"}


class Handler(BaseHTTPRequestHandler):
    server_version = "SampleLabM0/0.1"

    def log_message(self, fmt, *args):  # 安静
        pass

    def _json(self, code: int, obj):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def _file(self, path: Path, ctype: str, cache="no-store"):
        try:
            data = path.read_bytes()
        except OSError:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):  # noqa: N802
        parsed = urlparse(self.path)
        path = unquote(parsed.path)
        if path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        if path in ("/", "/index.html"):
            return self._file(OUT_DIR / "index.html", MIME[".html"])
        if path.startswith("/frames/"):
            target = (OUT_DIR / path.lstrip("/")).resolve()
            if OUT_DIR.resolve() in target.parents or target == OUT_DIR.resolve():
                if target.is_file():
                    return self._file(target, MIME.get(target.suffix.lower(), "application/octet-stream"))
            return self.send_error(404)
        if path.startswith("/media/"):
            return self._serve_media(path[len("/media/"):])
        if path == "/api/marks":
            return self._json(200, {"marks": read_jsonl(OUT_DIR / "manual_marks.jsonl")})
        if path == "/api/state":
            return self._json(200, read_json(OUT_DIR / "selections.json", {"selected": []}) or {"selected": []})
        if path.startswith("/api/"):
            return self._json(200, {"ok": True})
        return self.send_error(404)

    def _serve_media(self, vid: str):
        idx = read_json(OUT_DIR / "index.json") or {}
        v = next((x for x in idx.get("videos", []) if x["video_id"] == vid), None)
        if not v:
            return self.send_error(404)
        from .util import REPO_ROOT
        fpath = (REPO_ROOT / v["source_path"]).resolve()
        if not fpath.is_file():
            return self.send_error(404)
        size = fpath.stat().st_size
        rng = self.headers.get("Range")
        start, end = 0, size - 1
        partial = False
        if rng:
            m = re.match(r"bytes=(\d*)-(\d*)", rng.strip())
            if m:
                if m.group(1):
                    start = int(m.group(1))
                if m.group(2):
                    end = int(m.group(2))
                if end >= size:
                    end = size - 1
                if start > end or start >= size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.end_headers()
                    return
                partial = True
        length = end - start + 1
        self.send_response(206 if partial else 200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        if partial:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        with open(fpath, "rb") as f:
            f.seek(start)
            remain = length
            while remain > 0:
                chunk = f.read(min(1024 * 1024, remain))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (BrokenPipeError, ConnectionResetError):
                    break
                remain -= len(chunk)

    def do_POST(self):  # noqa: N802
        parsed = urlparse(self.path)
        try:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n).decode("utf-8")) if n else {}
        except Exception:  # noqa: BLE001
            return self._json(400, {"ok": False, "error": "bad json"})
        if parsed.path == "/api/marks":
            rows = read_jsonl(OUT_DIR / "manual_marks.jsonl")
            if body.get("id"):
                rows = [r for r in rows if r.get("id") != body["id"]]
                rows.append(body)
                write_jsonl(OUT_DIR / "manual_marks.jsonl", rows)
                return self._json(200, {"ok": True, "saved": len(rows)})
            return self._json(400, {"ok": False, "error": "missing id"})
        if parsed.path == "/api/marks/delete":
            rows = [r for r in read_jsonl(OUT_DIR / "manual_marks.jsonl") if r.get("id") != body.get("id")]
            write_jsonl(OUT_DIR / "manual_marks.jsonl", rows)
            return self._json(200, {"ok": True, "saved": len(rows)})
        if parsed.path == "/api/state":
            write_json(OUT_DIR / "selections.json", {"selected": body.get("selected", [])})
            return self._json(200, {"ok": True})
        return self._json(404, {"ok": False})


def serve(port: int = 8765):
    from .report import generate_report
    ensure_out()
    generate_report(verbose=False)
    httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"sample_lab 本地报告: http://127.0.0.1:{port}/")
    print("只监听本机；Ctrl+C 结束。")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
