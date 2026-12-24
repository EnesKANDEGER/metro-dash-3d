from __future__ import annotations

import functools
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

os.environ["PYTHONUTF8"] = "1"
DIST_DIR = (Path(__file__).resolve().parent.parent / "dist").resolve()
HOST = "0.0.0.0"
PORT = 8086


class MetroPwaHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".png": "image/png",
        ".ico": "image/x-icon",
    }

    def end_headers(self) -> None:
        path = self.path.split("?", 1)[0]
        if path in {"/", "/index.html", "/manifest.webmanifest"}:
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        else:
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        super().end_headers()

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        print(f"[MetroDash3D-PWA] {self.address_string()} - {format % args}", flush=True)


def main() -> None:
    handler = functools.partial(MetroPwaHandler, directory=str(DIST_DIR))
    server = ThreadingHTTPServer((HOST, PORT), handler)
    print(f"[MetroDash3D-PWA] Serving {DIST_DIR} on http://{HOST}:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
