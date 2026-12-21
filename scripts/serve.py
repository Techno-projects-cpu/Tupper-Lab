from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PAGE_ROUTES = {
    "/explore": "explore.html",
    "/studio": "studio.html",
    "/complex": "complex.html",
    "/mathematics": "mathematics.html",
    "/projects": "projects.html",
    "/presentation": "presentation.html",
    "/cryptography": "cryptography.html",
}
LEGACY_ROUTES = {f"{route}.html": route for route in PAGE_ROUTES}
LEGACY_ROUTES["/index.html"] = "/"


class CleanUrlHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _redirect_legacy_url(self):
        parsed = urlsplit(self.path)
        clean_path = LEGACY_ROUTES.get(parsed.path)
        if clean_path is None:
            return False
        destination = clean_path + (f"?{parsed.query}" if parsed.query else "")
        self.send_response(308)
        self.send_header("Location", destination)
        self.send_header("Content-Length", "0")
        self.end_headers()
        return True

    def do_GET(self):
        if self._redirect_legacy_url():
            return
        super().do_GET()

    def do_HEAD(self):
        if self._redirect_legacy_url():
            return
        super().do_HEAD()

    def translate_path(self, path):
        route = urlsplit(path).path.rstrip("/") or "/"
        page = PAGE_ROUTES.get(route)
        if page:
            return str(ROOT / page)
        return super().translate_path(path)


if __name__ == "__main__":
    port = int(__import__("os").environ.get("PORT", "4173"))
    server = ThreadingHTTPServer(("0.0.0.0", port), CleanUrlHandler)
    print(f"TupperLabs serving on http://0.0.0.0:{port} (clean page URLs enabled)")
    server.serve_forever()
