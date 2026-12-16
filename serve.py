# Small web server that runs the game on your PC
"""A tiny local web server for Slide Rush.

It works like `python -m http.server`, but tells the browser not to keep old
copies of the game files, so you always see the newest version after a change.
"""
import http.server
import os
import socketserver

# Use the port we're given (the Claude app may pick another one), otherwise 5173
PORT = int(os.environ.get("PORT", 5173))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), NoCacheHandler) as httpd:
        print(f"Slide Rush is running at http://localhost:{PORT}  (close this window to stop)")
        httpd.serve_forever()
