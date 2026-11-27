"""Los QR que genera web/qr.js se leen con un lector independiente (OpenCV).

Node genera los códigos con textos de 1 a 600 bytes (con acentos) en corrección L y M; Python los dibuja y
los lee. El lector por defecto de OpenCV falla a veces a una escala y lee a otra: un código cuenta como
válido si se lee igual a alguna de tres escalas o con el segundo detector. Se salta si faltan Node u OpenCV.
"""
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

import pytest

cv2 = pytest.importorskip("cv2")
np = pytest.importorskip("numpy")

RAIZ = Path(__file__).resolve().parent.parent
GENERADOR = r"""
import { codificar } from "./web/qr.js";
const out = [];
let s = 12345;
const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
const alf = "abcdefghijklmnopqrstuvwxyz0123456789{}:,\"áéíóúñ -_/#=.";
for (const ecl of ["M", "L"]) for (const L of [1, 10, 30, 80, 130, 210, 300, 420, 540]) for (let r = 0; r < 3; r++) {
  let t = ""; for (let i = 0; i < L; i++) t += alf[Math.floor(rnd() * alf.length)];
  const m = codificar(t, { ecl });
  out.push({ texto: t, filas: m.map((f) => f.map((c) => (c ? "1" : "0")).join("")) });
}
process.stdout.write(JSON.stringify(out));
"""


def _imagen(filas, esc):
    n = len(filas)
    q = 4
    img = np.full(((n + 2 * q) * esc, (n + 2 * q) * esc), 255, np.uint8)
    for y, fila in enumerate(filas):
        for x, b in enumerate(fila):
            if b == "1":
                img[(y + q) * esc:(y + q + 1) * esc, (x + q) * esc:(x + q + 1) * esc] = 0
    return img


@pytest.mark.skipif(shutil.which("node") is None, reason="sin Node")
def test_los_qr_se_leen_con_opencv():
    with tempfile.TemporaryDirectory() as tmp:
        guion = Path(tmp) / "gen.mjs"
        guion.write_text(GENERADOR.replace("./web/qr.js", (RAIZ / "web" / "qr.js").as_uri()), encoding="utf-8")
        salida = subprocess.run(["node", str(guion)], capture_output=True, check=True, cwd=RAIZ)
    casos = json.loads(salida.stdout.decode("utf-8"))
    det = cv2.QRCodeDetector()
    det2 = cv2.QRCodeDetectorAruco() if hasattr(cv2, "QRCodeDetectorAruco") else None
    fallas = []
    for c in casos:
        leido = False
        for esc in (6, 8, 10):
            texto, _, _ = det.detectAndDecode(_imagen(c["filas"], esc))
            if texto == c["texto"]:
                leido = True
                break
        if not leido and det2 is not None:
            texto, _, _ = det2.detectAndDecode(_imagen(c["filas"], 8))
            leido = texto == c["texto"]
        if not leido:
            fallas.append(len(c["texto"].encode("utf-8")))
    assert not fallas, f"{len(fallas)} de {len(casos)} QR no se leyeron (bytes: {fallas})"
