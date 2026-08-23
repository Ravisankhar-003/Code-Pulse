import http.server
import socketserver
import urllib.request
import json
import time

PORT = 8080

# In-memory cache for API requests: key -> (timestamp, res_bytes)
CACHE = {}
CACHE_TTL_SECONDS = 120

class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True

class ProxyHandler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/api/leetcode':
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)
            cache_key = post_data.decode('utf-8', errors='ignore')
            
            now = time.time()
            if cache_key in CACHE:
                ts, cached_res = CACHE[cache_key]
                if now - ts < CACHE_TTL_SECONDS:
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('X-SyncCode-Cache', 'HIT')
                    self.end_headers()
                    self.wfile.write(cached_res)
                    return
            
            try:
                req = urllib.request.Request(
                    'https://leetcode.com/graphql/',
                    data=post_data,
                    headers={
                        'Content-Type': 'application/json',
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept-Encoding': 'identity'
                    }
                )
                with urllib.request.urlopen(req, timeout=5) as resp:
                    res_body = resp.read()
                    CACHE[cache_key] = (now, res_body)
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.send_header('X-SyncCode-Cache', 'MISS')
                    self.end_headers()
                    self.wfile.write(res_body)
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
        else:
            self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
            super().do_POST()

    def end_headers(self):
        if not self.path.startswith('/api/'):
            self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
            self.send_header('Expires', '0')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

if __name__ == '__main__':
    ThreadedHTTPServer.allow_reuse_address = True
    server = ThreadedHTTPServer(("", PORT), ProxyHandler)
    print(f"SyncCode High-Speed Threaded Server running on http://localhost:{PORT}")
    server.serve_forever()
