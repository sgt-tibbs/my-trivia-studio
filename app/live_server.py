"""Trivia Studio live server: lets players answer on their own phones (Live mode).

Start it by double-clicking "Start live server.bat" in the workspace folder, or from the workspace root:
    python app/live_server.py [--port 8765]

It serves the phone page (join.html) and passes messages between the host screen and the phones.
Phones must be on the same Wi-Fi or network as this computer. Everything stays in memory: nothing is
written to disk, and stopping the server (close the window, or Ctrl+C) ends every game.
Standard library only.
"""
import json
import os
import secrets
import socket
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PORT = 8765
APP_DIR = Path(__file__).resolve().parent
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".json": "application/json"}
MAX_PLAYERS = 250
MAX_BODY = 512 * 1024
PING_SECONDS = 15

games = {}
games_lock = threading.Lock()


class Game:
    def __init__(self, pin):
        self.pin = pin
        self.key = secrets.token_urlsafe(18)
        self.players = {}           # id -> {"name", "token"}
        self.public = {"phase": "lobby"}
        self.private = {}           # player id -> dict sent only to that phone
        self.version = 0
        self.events = []            # for the host: (type, data), numbered from 1
        self.q_index = None         # the question that is open for answers
        self.q_started = 0.0
        self.answered = set()
        self.closed = False
        self.touched = time.time()
        self.cond = threading.Condition()

    def push(self, etype, data):
        """Queue an event for the host screen (caller holds cond)."""
        self.events.append((etype, data))
        self.cond.notify_all()


def new_pin():
    while True:
        pin = f"{secrets.randbelow(900000) + 100000}"
        if pin not in games:
            return pin


def clean_old_games():
    now = time.time()
    with games_lock:
        for pin in [p for p, g in games.items() if (g.closed and now - g.touched > 60) or now - g.touched > 12 * 3600]:
            del games[pin]


def lan_addresses():
    """This computer's addresses on the local network, the one with the default route first."""
    found = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))  # picks a route; sends nothing
        found.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            found.append(info[4][0])
    except OSError:
        pass
    out = []
    for ip in found:
        if ip not in out and not ip.startswith(("127.", "169.254.", "0.")):
            out.append(ip)
    return out


class Handler(BaseHTTPRequestHandler):
    server_version = "TriviaStudioLive/1"

    def log_message(self, fmt, *args):  # keep the window quiet; joins are printed instead
        pass

    # ---------- helpers ----------
    def cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Last-Event-ID")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def reply(self, code, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def fail(self, code, message):
        self.reply(code, {"ok": False, "error": message})

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            raise ValueError("too large")
        raw = self.rfile.read(n) if n else b"{}"
        data = json.loads(raw.decode("utf-8") or "{}")
        if not isinstance(data, dict):
            raise ValueError("not an object")
        return data

    def game(self, pin):
        with games_lock:
            g = games.get(str(pin or ""))
        return g if g and not g.closed else None

    def host_game(self, data):
        g = self.game(data.get("pin"))
        if not g or not secrets.compare_digest(str(data.get("key", "")), g.key):
            return None
        g.touched = time.time()
        return g

    def sse_start(self):
        self.send_response(200)
        self.cors()
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()

    def sse(self, event, data, eid=None):
        msg = (f"id: {eid}\n" if eid is not None else "") + f"event: {event}\ndata: {json.dumps(data)}\n\n"
        self.wfile.write(msg.encode("utf-8"))
        self.wfile.flush()

    def ping(self):
        self.wfile.write(b": ping\n\n")
        self.wfile.flush()

    # ---------- routes ----------
    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        url = urlparse(self.path)
        qs = {k: v[0] for k, v in parse_qs(url.query).items()}
        try:
            if url.path == "/api/info":
                port = self.server.server_address[1]
                return self.reply(200, {"ok": True, "app": "trivia-studio-live", "version": 1, "port": port,
                                        "urls": [f"http://{ip}:{port}/join" for ip in lan_addresses()]})
            if url.path == "/api/host/events":
                return self.host_events(qs)
            if url.path == "/api/play/events":
                return self.play_events(qs)
            return self.static(url.path)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def do_POST(self):
        url = urlparse(self.path)
        try:
            data = self.body()
        except (ValueError, UnicodeDecodeError):
            return self.fail(400, "Bad request")
        routes = {"/api/host/create": self.host_create, "/api/host/state": self.host_state, "/api/host/kick": self.host_kick,
                  "/api/host/end": self.host_end, "/api/join": self.join, "/api/answer": self.answer}
        fn = routes.get(url.path)
        if not fn:
            return self.fail(404, "Not found")
        try:
            fn(data)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def static(self, path):
        if path in ("/", ""):
            path = "/index.html"
        if path in ("/join", "/join/"):
            path = "/join.html"
        target = (APP_DIR / path.lstrip("/")).resolve()
        if APP_DIR not in target.parents or target.suffix not in TYPES or not target.is_file():
            return self.fail(404, "Not found")
        body = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", TYPES[target.suffix])
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    # ---------- host ----------
    def host_create(self, data):
        clean_old_games()
        with games_lock:
            g = Game(new_pin())
            games[g.pin] = g
        print(f"  New game, PIN {g.pin}")
        self.reply(200, {"ok": True, "pin": g.pin, "key": g.key})

    def host_state(self, data):
        g = self.host_game(data)
        if not g:
            return self.fail(404, "Game not found")
        public = data.get("public")
        private = data.get("private") or {}
        if not isinstance(public, dict) or not isinstance(private, dict):
            return self.fail(400, "Bad state")
        with g.cond:
            if public.get("phase") == "question" and public.get("q") != g.q_index:
                g.q_index = public.get("q")
                g.q_started = time.time()
                g.answered = set()
            elif public.get("phase") != "question":
                g.q_index = None
            g.public = public
            g.private = private
            g.version += 1
            g.cond.notify_all()
        self.reply(200, {"ok": True})

    def host_kick(self, data):
        g = self.host_game(data)
        if not g:
            return self.fail(404, "Game not found")
        with g.cond:
            g.players.pop(str(data.get("id")), None)
            g.cond.notify_all()
        self.reply(200, {"ok": True})

    def host_end(self, data):
        g = self.host_game(data)
        if g:
            with g.cond:
                g.closed = True
                g.cond.notify_all()
            print(f"  Game {g.pin} ended")
        self.reply(200, {"ok": True})

    def host_events(self, qs):
        g = self.host_game(qs)
        if not g:
            return self.fail(404, "Game not found")
        try:
            last = int(self.headers.get("Last-Event-ID") or 0)
        except ValueError:
            last = 0
        self.sse_start()
        with g.cond:
            players = [{"id": pid, "name": p["name"]} for pid, p in g.players.items()]
        self.sse("hello", {"players": players})
        while True:
            with g.cond:
                g.cond.wait_for(lambda: len(g.events) > last or g.closed, timeout=PING_SECONDS)
                new, closed = g.events[last:], g.closed
            if closed:
                return
            if not new:
                self.ping()
                continue
            for etype, edata in new:
                last += 1
                self.sse(etype, edata, last)

    # ---------- players ----------
    def join(self, data):
        g = self.game(str(data.get("pin", "")).replace(" ", ""))
        if not g:
            return self.fail(404, "No game with that PIN. Check the number on the big screen.")
        name = " ".join(str(data.get("name", "")).split())[:16]
        if not name:
            return self.fail(400, "Type a nickname first.")
        with g.cond:
            if any(p["name"].lower() == name.lower() for p in g.players.values()):
                return self.fail(409, "Someone already has that name. Try another.")
            if len(g.players) >= MAX_PLAYERS:
                return self.fail(409, "This game is full.")
            pid, token = secrets.token_hex(4), secrets.token_urlsafe(12)
            g.players[pid] = {"name": name, "token": token}
            g.push("join", {"id": pid, "name": name})
        g.touched = time.time()
        print(f"  {name} joined game {g.pin}")
        self.reply(200, {"ok": True, "id": pid, "token": token, "name": name})

    def player(self, g, pid, token):
        p = g.players.get(str(pid))
        return p if p and secrets.compare_digest(str(token or ""), p["token"]) else None

    def answer(self, data):
        g = self.game(data.get("pin"))
        if not g:
            return self.fail(404, "The game has ended.")
        pid = str(data.get("id"))
        with g.cond:
            if not self.player(g, pid, data.get("token")):
                return self.fail(403, "You are not in this game.")
            if g.q_index is None or data.get("q") != g.q_index:
                return self.fail(409, "Too late for that one.")
            if pid in g.answered:
                return self.fail(409, "You already answered.")
            g.answered.add(pid)
            ms = int((time.time() - g.q_started) * 1000)
            answer = data.get("answer")
            if isinstance(answer, str):
                answer = answer[:80]
            elif not isinstance(answer, int):
                answer = None
            g.push("answer", {"id": pid, "q": g.q_index, "answer": answer, "ms": ms})
        self.reply(200, {"ok": True})

    def play_events(self, qs):
        g = self.game(qs.get("pin"))
        if not g:
            return self.fail(404, "The game has ended.")
        pid = qs.get("id", "")
        p = self.player(g, pid, qs.get("token"))
        if not p:
            return self.fail(403, "You are not in this game.")
        self.sse_start()
        seen = -1
        while True:
            with g.cond:
                g.cond.wait_for(lambda: g.version != seen or g.closed or pid not in g.players, timeout=PING_SECONDS)
                gone, closed, version = pid not in g.players, g.closed, g.version
                state = {"public": g.public, "private": g.private.get(pid, {}), "you": {"name": p["name"]},
                         "answered": pid in g.answered}
            if gone:
                self.sse("kicked", {})
                return
            if closed:
                self.sse("ended", {})
                return
            if version == seen:
                self.ping()
                continue
            seen = version
            self.sse("state", state)


class Server(ThreadingHTTPServer):
    """One server per port. On Windows, address reuse would let a second copy share the port
    and steal half the requests, so the port is taken exclusively there instead."""
    daemon_threads = True
    allow_reuse_address = os.name != "nt"

    def server_bind(self):
        if os.name == "nt" and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def main():
    sys.stdout.reconfigure(line_buffering=True)
    port = PORT
    if "--port" in sys.argv:
        port = int(sys.argv[sys.argv.index("--port") + 1])
    try:
        server = Server(("0.0.0.0", port), Handler)
    except OSError:
        print(f"\nPort {port} is busy: the live server is probably already running in another window.")
        print("Close the other window first, or start this one with --port 8766.\n")
        return 1
    ips = lan_addresses()
    print("\n  Trivia Studio live server is running.  Keep this window open while you play.\n")
    print("  1. Open Trivia Studio as usual, press Play and choose 'Live, on phones'.")
    print("  2. Players open this address on their phones (same Wi-Fi as this computer):")
    for ip in ips or ["<this computer's IP address>"]:
        print(f"        http://{ip}:{port}/join")
    print("\n  If Windows asks whether to allow access, allow it on private networks.")
    print("  To stop: close this window or press Ctrl+C.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Stopped.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
