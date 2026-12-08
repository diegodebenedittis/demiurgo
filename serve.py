"""DEMIURGO – server locale per le prove.

Avvia due server sulla cartella dell'app:
  - http://localhost:8000        -> Chrome sul PC (localhost conta già come contesto sicuro)
  - https://<IP del PC>:8443     -> Meta Quest in rete locale (WebXR e microfono vogliono HTTPS)

Al primo avvio crea in certs/ un certificato autofirmato valido per l'IP del PC.
Sul Quest il browser mostra un avviso: "Avanzate" -> "Procedi". Se l'IP del PC cambia,
il certificato viene rigenerato da solo.

Uso:  python serve.py
"""
import http.server
import os
import socket
import ssl
import subprocess
import threading
from pathlib import Path

CARTELLA = Path(__file__).resolve().parent
CERTS = CARTELLA / "certs"
PORTA_HTTP = 8000
PORTA_HTTPS = 8443


def ip_locale():
    """IP del PC in rete locale (quello che il Quest deve raggiungere)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("192.168.0.1", 1))  # nessun pacchetto inviato: serve solo a scegliere l'interfaccia
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def trova_openssl():
    """openssl di Git for Windows o quello nel PATH."""
    candidati = [
        r"C:\Program Files\Git\usr\bin\openssl.exe",
        r"C:\Program Files\Git\mingw64\bin\openssl.exe",
        "openssl",
    ]
    for c in candidati:
        if c == "openssl" or os.path.exists(c):
            return c
    return "openssl"


def prepara_certificato(ip):
    """Crea (o rigenera se l'IP è cambiato) il certificato autofirmato."""
    CERTS.mkdir(exist_ok=True)
    crt, key, ip_file = CERTS / "demiurgo.crt", CERTS / "demiurgo.key", CERTS / "ip.txt"
    if crt.exists() and key.exists() and ip_file.exists() and ip_file.read_text().strip() == ip:
        return crt, key
    print(f"Creo il certificato HTTPS per {ip} ...")
    subprocess.run([
        trova_openssl(), "req", "-x509", "-newkey", "rsa:2048", "-nodes",
        "-keyout", str(key), "-out", str(crt), "-days", "825",
        "-subj", "/CN=DEMIURGO locale",
        "-addext", f"subjectAltName=IP:{ip},IP:127.0.0.1,DNS:localhost",
    ], check=True, capture_output=True)
    ip_file.write_text(ip)
    return crt, key


class Gestore(http.server.SimpleHTTPRequestHandler):
    """File statici senza cache, così ogni modifica si vede subito."""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".gz": "application/gzip",
        ".wasm": "application/wasm",
    }

    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(CARTELLA), **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # niente rumore nella console


def avvia():
    ip = ip_locale()
    crt, key = prepara_certificato(ip)

    http_srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORTA_HTTP), Gestore)
    https_srv = http.server.ThreadingHTTPServer(("0.0.0.0", PORTA_HTTPS), Gestore)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(crt, key)
    https_srv.socket = ctx.wrap_socket(https_srv.socket, server_side=True)

    threading.Thread(target=http_srv.serve_forever, daemon=True).start()
    print("DEMIURGO in esecuzione")
    print(f"  PC    : http://localhost:{PORTA_HTTP}/")
    print(f"  Quest : https://{ip}:{PORTA_HTTPS}/   (avviso certificato: Avanzate -> Procedi)")
    print("Ctrl+C per fermare.")
    try:
        https_srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    avvia()
