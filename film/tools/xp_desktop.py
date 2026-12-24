from urllib.parse import urlsplit, unquote
import mimetypes

from studio_paths import FILM
ROOT = FILM.parent / "references/clone/win32-run-clone/build/client"
ORIGIN = "https://xp.xgram.invalid"


def mount(ctx, *, isolated=True, origin=ORIGIN):
    if not (ROOT / "_app/immutable/pages/xp/desktop.svelte-c1e872ea.js").is_file():
        raise FileNotFoundError("需要 win32.run 9ca31a7 的本地 build/client")

    def serve(route):
        url = urlsplit(route.request.url)
        if (url.scheme, url.netloc) != ("https", urlsplit(origin).netloc):
            return route.abort()
        path = unquote(url.path).lstrip("/")
        if not path:
            return route.fulfill(path=FILM / "engine/studio/xp.html", content_type="text/html")
        if path == "html/games/minesweeper/index.html":
            # The game iframe has its own global scope. Keep its SHA-512 check
            # and load the identical jQuery build without allowing CDN traffic.
            html = (ROOT / path).read_text(encoding="utf-8").replace(
                "https://cdnjs.cloudflare.com/ajax/libs/jquery/3.6.1/jquery.min.js",
                "/vendor/jquery/jquery.min.js")
            return route.fulfill(body=html, content_type="text/html; charset=utf-8")
        base = ROOT
        if path.startswith("vendor/"):
            base = FILM / "engine/vendor"
            path = path[7:]
        file = (base / path).resolve()
        if not file.is_relative_to(base.resolve()) or not file.is_file():
            return route.fulfill(status=404, body="")
        if file.name == "welcome.svelte-76fbfe57.js":
            # Both the startup sound and timeout can fire. After Svelte teardown
            # the exported destroy getter no longer returns a function.
            js = file.read_text(encoding="utf-8").replace("l.destroy()", "u||i()")
            return route.fulfill(body=js, content_type="text/javascript")
        if file.name == "notepad.svelte-88bab7f7.js":
            # The bundled editor schedules two focus calls 500 ms after opening.
            # A closed, minimized or covered window must not steal focus back.
            js = file.read_text(encoding="utf-8").replace(
                "i.contentWindow.editor.focus()",
                "i?.isConnected&&!document.querySelector('dialog[open]')&&"
                "(!window.desktop?.windows||desktop.windows.front()==='note')&&"
                "i.contentWindow?.editor?.focus()",
            )
            return route.fulfill(body=js, content_type="text/javascript")
        mime = {".js":"text/javascript", ".css":"text/css", ".json":"application/json"}
        route.fulfill(path=file, content_type=mime.get(file.suffix) or
                      mimetypes.guess_type(file.name)[0] or "application/octet-stream")
    if isolated:
        ctx.route("**/*", lambda route: route.abort())
    ctx.route(origin + "/**", serve)
    return origin + "/"


def ready(page):
    page.locator("#start-menu-btn").wait_for()
    page.get_by_text("Welcome", exact=True).wait_for(state="hidden")
    page.add_script_tag(path=str(FILM / "site/ping/desktop.js"))
