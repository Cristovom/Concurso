"""Loopback test launcher. Serve only PWA assets, never the runtime directory."""
from pathlib import Path
import threading
import time
import urllib.request
import webbrowser

import uvicorn
from fastapi import HTTPException
from fastapi.responses import FileResponse
from api import app

ROOT = Path(__file__).resolve().parent.parent
URL = "http://127.0.0.1:8766/Concurso/"
ASSETS = {
    "index.html", "conta.html", "concursos.html", "simulados.html", "semanais.html",
    "provas.html", "resgate.html", "manifest.webmanifest", "icon-192.png", "icon-512.png",
    "provas-data.json", "radar.json", "version.json", "agenda.js", "bancos.js", "backup.js",
    "concursos.js", "conta.js", "cronograma.js", "desempenho.js", "editais.js", "espaco.js",
    "painel.js", "profiles.js", "revisao.js", "sw.js", "sync-config.js",
}

@app.get("/Concurso/{asset:path}")
def application(asset: str):
    asset = asset or "index.html"
    path = (ROOT / asset).resolve()
    allowed = (asset in ASSETS or (path.parent == ROOT / "packs" and path.suffix == ".json")
               or (path.parent == ROOT / "docs" and path.suffix == ".pdf"))
    if not allowed or not path.is_relative_to(ROOT) or not path.is_file():
        raise HTTPException(404)
    return FileResponse(path, media_type="text/javascript" if asset.endswith(".js") else None)

def open_app():
    for _ in range(50):
        try:
            with urllib.request.urlopen(URL+"version.json", timeout=1):
                webbrowser.open(URL)
                return
        except OSError:
            time.sleep(0.2)

if __name__ == "__main__":
    threading.Thread(target=open_app,daemon=True).start()
    print("Revisa TI local: "+URL)
    uvicorn.run(app, host="127.0.0.1", port=8766)
