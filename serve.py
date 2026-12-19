#!/usr/bin/env python3
import http.server, socketserver, os, sys, json, time, urllib.parse

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'site')
PORT = int(os.environ.get('PORT', '12000'))
CONTACT_QR_DIR = os.path.join(ROOT, 'c22')
CONTACT_QR_META = os.path.join(CONTACT_QR_DIR, 'contact-qr.json')
CONTACT_QR_TOKEN = os.environ.get('CONTACT_QR_ADMIN_TOKEN', 'merryxmas')
CONTACT_QR_MAX_BYTES = 2 * 1024 * 1024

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

    def _json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _contact_qr_meta(self):
        try:
            with open(CONTACT_QR_META, encoding='utf-8') as f:
                meta = json.load(f)
        except (OSError, ValueError):
            return None
        filename = meta.get('filename') if isinstance(meta, dict) else None
        if not filename or os.path.basename(filename) != filename:
            return None
        if not os.path.isfile(os.path.join(CONTACT_QR_DIR, filename)):
            return None
        return meta

    def _contact_qr_get(self):
        meta = self._contact_qr_meta()
        if not meta:
            self._json(404, {'error': 'not_found'})
            return
        updated = meta.get('updatedAt', 0)
        self._json(200, {
            'url': '/c22/' + meta['filename'] + '?v=' + str(updated),
            'updatedAt': updated,
            'caption': meta.get('caption', ''),
        })

    def _contact_qr_post(self):
        if self.headers.get('X-Contact-Qr-Token', '') != CONTACT_QR_TOKEN:
            self._json(401, {'error': 'unauthorized'})
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            length = 0
        if length <= 0:
            self._json(400, {'error': 'empty_body'})
            return
        if length > CONTACT_QR_MAX_BYTES:
            self._json(413, {'error': 'too_large'})
            return
        data = self.rfile.read(length)
        if len(data) != length:
            self._json(400, {'error': 'short_body'})
            return
        if data.startswith(b'\x89PNG\r\n\x1a\n'):
            ext, mime = '.png', 'image/png'
        elif data.startswith(b'\xff\xd8\xff'):
            ext, mime = '.jpg', 'image/jpeg'
        elif len(data) >= 12 and data[:4] == b'RIFF' and data[8:12] == b'WEBP':
            ext, mime = '.webp', 'image/webp'
        else:
            self._json(415, {'error': 'unsupported_type'})
            return
        filename = 'contact-qr' + ext
        target = os.path.join(CONTACT_QR_DIR, filename)
        tmp = target + '.tmp'
        with open(tmp, 'wb') as f:
            f.write(data)
        os.replace(tmp, target)
        for old_ext in ('.png', '.jpg', '.jpeg', '.webp'):
            old = os.path.join(CONTACT_QR_DIR, 'contact-qr' + old_ext)
            if old != target and os.path.isfile(old):
                try:
                    os.remove(old)
                except OSError:
                    pass
        updated = int(time.time() * 1000)
        with open(CONTACT_QR_META, 'w', encoding='utf-8') as f:
            json.dump({'filename': filename, 'mime': mime, 'updatedAt': updated}, f, ensure_ascii=False)
        self._json(200, {'url': '/c22/' + filename + '?v=' + str(updated), 'updatedAt': updated})

    def _contact_qr_delete(self):
        if self.headers.get('X-Contact-Qr-Token', '') != CONTACT_QR_TOKEN:
            self._json(401, {'error': 'unauthorized'})
            return
        for ext in ('.png', '.jpg', '.jpeg', '.webp'):
            path = os.path.join(CONTACT_QR_DIR, 'contact-qr' + ext)
            if os.path.isfile(path):
                try:
                    os.remove(path)
                except OSError:
                    pass
        try:
            os.remove(CONTACT_QR_META)
        except OSError:
            pass
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path in ('/', '/index.html'):
            self.send_response(302)
            self.send_header('Location', '/c22/')
            self.end_headers()
            return
        if path == '/api/contact-qr':
            self._contact_qr_get()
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
        if self.path == '/api/contact-qr':
            self._contact_qr_post()
            return
        if self.path.startswith('/api/'):
            self.send_response(204)
            self.end_headers()
            return
        self.send_response(404)
        self.end_headers()

    def do_DELETE(self):
        if self.path == '/api/contact-qr':
            self._contact_qr_delete()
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
