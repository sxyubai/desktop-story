from pathlib import Path
from urllib.parse import urlsplit, unquote
import mimetypes

FILM = Path(__file__).resolve().parents[1]
ROOT = FILM.parent / "references/clone/win32-run-clone/build/client"
ORIGIN = "https://xp.xgram.invalid"


def mount(ctx, *, isolated=True):
    if not (ROOT / "_app/immutable/pages/xp/desktop.svelte-c1e872ea.js").is_file():
        raise FileNotFoundError("需要 win32.run 9ca31a7 的本地 build/client")

    def serve(route):
        url = urlsplit(route.request.url)
        if (url.scheme, url.netloc) != ("https", "xp.xgram.invalid"):
            return route.abort()
        path = unquote(url.path).lstrip("/")
        if not path:
            return route.fulfill(path=FILM / "engine/studio/xp.html", content_type="text/html")
        base = ROOT
        if path.startswith("vendor/"):
            base = FILM / "engine/vendor"
            path = path[7:]
        file = (base / path).resolve()
        if not file.is_relative_to(base.resolve()) or not file.is_file():
            return route.fulfill(status=404, body="")
        mime = {".js":"text/javascript", ".css":"text/css", ".json":"application/json"}
        route.fulfill(path=file, content_type=mime.get(file.suffix) or
                      mimetypes.guess_type(file.name)[0] or "application/octet-stream")
    if isolated:
        ctx.route("**/*", lambda route: route.abort())
    ctx.route(ORIGIN + "/**", serve)
    return ORIGIN + "/"


def ready(page):
    page.locator("#start-menu-btn").wait_for()
    page.get_by_text("Welcome", exact=True).wait_for(state="hidden")
    page.add_script_tag(path=str(FILM / "site/ping/desktop.js"))
