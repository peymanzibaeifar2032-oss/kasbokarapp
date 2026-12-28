#!/usr/bin/env python3
"""Portable browser discovery & app-vs-external error separation for LINGUA AI tests."""
import os
import shutil
from urllib.parse import urlparse


def find_chrome():
    """Return a system Chrome/Chromium binary if available, or None for Playwright bundled Chromium."""
    env_bin = os.environ.get("CHROME_BIN", "").strip()
    if env_bin and os.path.isfile(env_bin) and os.access(env_bin, os.X_OK):
        return env_bin
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        found = shutil.which(name)
        if found:
            return found
    return None


def launch_browser(playwright, headless=True):
    """Launch Chromium portably without any hardcoded /usr/bin/google-chrome path."""
    exe = find_chrome()
    kwargs = {"headless": headless, "args": ["--no-sandbox"]}
    if exe:
        kwargs["executable_path"] = exe
    return playwright.chromium.launch(**kwargs)


def is_local_url(url):
    if not url:
        return True
    if url.startswith("file://") or url.startswith("data:") or url.startswith("blob:"):
        return True
    try:
        host = (urlparse(url).hostname or "").lower()
    except Exception:
        return True
    return host in ("127.0.0.1", "localhost", "::1", "")


def attach_error_collectors(page):
    """Attach Playwright listeners that separate app-own errors from external resource errors.
    Returns (app_errors, external_errors).
    """
    app_errors = []
    external_errors = []

    def on_pageerror(err):
        app_errors.append(f"pageerror: {err}")

    def on_console(msg):
        if msg.type != "error":
            return
        text = msg.text or ""
        loc_url = ""
        try:
            loc_url = (msg.location or {}).get("url", "") or ""
        except Exception:
            loc_url = ""
        if "favicon" in text.lower() or "favicon" in loc_url.lower():
            return
        if loc_url and not is_local_url(loc_url):
            external_errors.append(f"console[{loc_url}]: {text}")
            return
        if "ERR_NAME_NOT_RESOLVED" in text or "Failed to load resource" in text:
            # Check if it's purely an external fetch error already tracked via requestfailed/response
            if any(x in text for x in ("netlify.app", "youtube.com", "ytimg.com")):
                external_errors.append(f"console[external]: {text}")
                return
            if not loc_url or is_local_url(loc_url):
                # Chromium often logs 'Failed to load resource: net::ERR_NAME_NOT_RESOLVED' with empty loc_url
                # when an external fetch fails; record as external if no local request failed.
                if "ERR_NAME_NOT_RESOLVED" in text or "ERR_INTERNET_DISCONNECTED" in text:
                    external_errors.append(f"console[net]: {text}")
                    return
        app_errors.append(f"console: {text} ({loc_url})" if loc_url else f"console: {text}")

    def on_response(resp):
        if resp.status < 400:
            return
        url = resp.url or ""
        if "favicon" in url.lower():
            return
        if is_local_url(url):
            app_errors.append(f"http {resp.status}: {url}")
        else:
            external_errors.append(f"http {resp.status}: {url}")

    def on_requestfailed(req):
        url = req.url or ""
        if "favicon" in url.lower():
            return
        failure = req.failure or "failed"
        if is_local_url(url):
            app_errors.append(f"requestfailed {failure}: {url}")
        else:
            external_errors.append(f"requestfailed {failure}: {url}")

    page.on("pageerror", on_pageerror)
    page.on("console", on_console)
    page.on("response", on_response)
    page.on("requestfailed", on_requestfailed)
    return app_errors, external_errors


def lingua_handler(directory):
    """HTTP handler that serves `directory` both at / and at /lingua/.
    The deployed public/lingua/index.html uses <base href="/lingua/">, so its scripts
    are requested under /lingua/. Mapping that prefix lets the same tests run against
    the source web/ folder and against public/lingua/ in the kasbokarapp repo.
    """
    import http.server

    class _LinguaHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(directory), **k)

        def translate_path(self, path):
            clean = path.split("?", 1)[0].split("#", 1)[0]
            if clean == "/lingua":
                path = "/"
            elif clean.startswith("/lingua/"):
                path = "/" + path[len("/lingua/"):]
            return super().translate_path(path)

        def do_GET(self):
            if self.path.split("?", 1)[0] == "/favicon.ico":
                self.send_response(204)
                self.end_headers()
                return
            return super().do_GET()

        def log_message(self, *a):
            pass

    return _LinguaHandler
