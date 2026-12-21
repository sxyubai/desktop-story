"""Studio asset import and offline readers. Virtual apps receive no host filesystem paths."""
import base64
from io import BytesIO
from pathlib import Path
import zipfile

ASSETS = Path(__file__).resolve().parents[1] / "assets_media"
MAX_IMPORT = 64 * 1024 * 1024
MAX_DOC = 24 * 1024 * 1024
TYPES = frozenset("png jpg jpeg webp bmp gif wav mp3 flac ogg mp4 webm m4v pdf docx xlsx csv txt md srt json log".split())


def write_asset(frame, content, destination, metadata=None):
    if len(content) > MAX_IMPORT:
        raise ValueError("单份素材上限 64 MiB")
    return frame.evaluate("""([path,bytes,attrs])=>{
      if(desktop.files.exists(path))throw Error('同名文件已存在')
      return desktop.files.write(path,Uint8Array.fromBase64(bytes),attrs).path
    }""", [destination, base64.b64encode(content).decode("ascii"), metadata or {}])


def import_asset(frame, source, destination, metadata=None, root=ASSETS):
    root = root.resolve()
    path = (root / source).resolve()
    if not path.is_relative_to(root) or not path.is_file() or path.suffix[1:].lower() not in TYPES:
        raise ValueError("请选择 assets_media 下支持的素材")
    if path.stat().st_size > MAX_IMPORT:
        raise ValueError("单份素材上限 64 MiB")
    return write_asset(frame, path.read_bytes(), destination, metadata)


def inspect_document(kind, encoded, page=0):
    if len(encoded) > (MAX_DOC * 4 // 3 + 4):
        raise ValueError("文档预览上限 24 MiB")
    raw = base64.b64decode(encoded, validate=True)
    if not isinstance(page, int) or page < 0:
        raise ValueError("页码无效")
    if kind == "pdf":
        import fitz
        with fitz.open(stream=raw, filetype="pdf") as doc:
            if doc.needs_pass or page >= len(doc):
                raise ValueError("PDF 已加密或页码不存在")
            sheet = doc[page]
            scale = min(2, 1800 / max(sheet.rect.width, sheet.rect.height, 1))
            pix = sheet.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
            return dict(kind=kind, pages=len(doc), image=base64.b64encode(pix.tobytes("png")).decode("ascii"))
    if kind not in ("docx", "xlsx"):
        raise ValueError("不支持的文档类型")
    with zipfile.ZipFile(BytesIO(raw)) as archive:
        if sum(info.file_size for info in archive.infolist()) > 80 * 1024 * 1024:
            raise ValueError("文档解压后超过预览容量")
    if kind == "docx":
        from docx import Document
        from docx.text.paragraph import Paragraph
        doc = Document(BytesIO(raw))
        blocks = []
        for part in doc.iter_inner_content():
            if isinstance(part, Paragraph):
                blocks.append(dict(text=part.text, style=part.style.name if part.style else ""))
            else:
                blocks.append(dict(rows=[[c.text for c in row.cells] for row in part.rows]))
        return dict(kind=kind, pages=1, blocks=blocks)
    from openpyxl import load_workbook
    workbook = load_workbook(BytesIO(raw), read_only=True, data_only=True, keep_links=False)
    try:
        sheet = workbook.worksheets[page]
        rows = [[str(value) if value is not None else "" for value in row]
                for row in sheet.iter_rows(max_row=min(sheet.max_row or 500, 500),
                                           max_col=min(sheet.max_column or 40, 40), values_only=True)]
        return dict(kind=kind, pages=len(workbook.worksheets), sheet=sheet.title, rows=rows,
                    limited=(sheet.max_row or 0)>500 or (sheet.max_column or 0)>40)
    finally:
        workbook.close()


def attach_reader(page):
    def render(source, kind, encoded, number):
        if source["frame"].parent_frame != page.main_frame:
            raise ValueError("请从虚拟桌面打开文档")
        try:
            return inspect_document(kind, encoded, number)
        except ImportError as exc:
            return {"error": f"缺少本机文档组件 {exc.name}"}
        except Exception as exc:
            return {"error": str(exc) if isinstance(exc, ValueError) else "文件损坏或格式不受支持"}
    page.expose_binding("studioDocument", render)
