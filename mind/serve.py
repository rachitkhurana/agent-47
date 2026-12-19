# Lets the page ask her mind, on this Mac only. mind/.venv/bin/python mind/serve.py
import json, pathlib, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from brain import Brain
brain = Brain(str(pathlib.Path(__file__).parent / 'models/agent47')); brain.decide('Warm up.', ['calm'], ['watch'])
class H(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.headers.get('Content-Type') != 'application/json': return self.send_error(415)
        try:
            q = json.loads(self.rfile.read(min(int(self.headers.get('Content-Length', 0)), 20000))); t = time.perf_counter()
            mood, act = brain.decide(str(q['text'])[:600], q['moods'], q['actions']); out = json.dumps({'mood': mood, 'action': act, 'ms': round(1000 * (time.perf_counter() - t))}).encode()
        except (KeyError, ValueError, TypeError): return self.send_error(400)
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out)
    def log_message(self, *a): pass   # what he types is not written anywhere
print('her mind is listening on 127.0.0.1:4750', flush=True); HTTPServer(('127.0.0.1', 4750), H).serve_forever()
