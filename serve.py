#!/usr/bin/env python3
"""Serveur local avec en-têtes de sécurité. Usage : python3 serve.py [port]"""
import sys,http.server
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.wasm':'application/wasm','.svg':'image/svg+xml','.json':'application/json'}
    def end_headers(self):
        for k,v in {"Content-Security-Policy":"frame-ancestors 'none'","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer",
          "Permissions-Policy":"camera=(self), microphone=(), geolocation=(), payment=()","Cross-Origin-Opener-Policy":"same-origin",
          "Cross-Origin-Resource-Policy":"same-origin","Cache-Control":"no-cache"}.items(): self.send_header(k,v)
        super().end_headers()
http.server.ThreadingHTTPServer(("127.0.0.1",int(sys.argv[1]) if len(sys.argv)>1 else 8080),H).serve_forever()
