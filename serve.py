#!/usr/bin/env python3
import http.server, socketserver, os, sys, json, urllib.parse

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site')
PORT = int(os.environ.get('PORT', '12000'))

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.mjs': 'text/javascript',
        '.js': 'text/javascript',
        '.wasm': 'application/wasm',
        '.webp': 'image/webp',
        '.woff2': 'font/woff2',
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path in ('/', '/index.html'):
            self.send_response(302)
            self.send_header('Location', '/c22/')
            self.end_headers()
            return
        if path.startswith('/api/'):
            self.send_response(204)
            self.end_headers()
            return
        if path == '/c22':
            self.send_response(301)
            self.send_header('Location', '/c22/')
            self.end_headers()
            return
        if path == '/gallery':
            self.send_response(301)
            self.send_header('Location', '/gallery/')
            self.end_headers()
            return
        if path.endswith('/') and os.path.isfile(os.path.join(ROOT, path.lstrip('/'), 'index.html')):
            self.path = path + 'index.html'
        super().do_GET()

    def do_POST(self):
        if self.path.startswith('/api/'):
            self.send_response(204)
            self.end_headers()
            return
        self.send_response(404)
        self.end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write('%s - %s\n' % (self.address_string(), fmt % args))

if __name__ == '__main__':
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('0.0.0.0', PORT), Handler) as httpd:
        print(f'serving {ROOT} on :{PORT}', flush=True)
        httpd.serve_forever()
