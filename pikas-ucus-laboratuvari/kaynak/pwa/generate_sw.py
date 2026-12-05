"""Build the final static app shell after assembling the deployable dist/ tree."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import quote

parser = argparse.ArgumentParser()
parser.add_argument("dist", type=Path)
args = parser.parse_args()
dist = args.dist.resolve()
template = Path(__file__).with_name("service-worker.template.js").read_text()
# Inventory, usage responses, session data and arbitrary downloadable records are excluded.
root_files = {"index.html", "manifest.webmanifest", "PIKAS_Model_Serisi.csv"}
approved_dirs = {"assets", "rehber"}
static_exts = {".js", ".mjs", ".css", ".png", ".svg", ".webp", ".jpg", ".jpeg",
               ".avif", ".ico", ".woff", ".woff2", ".ttf", ".vtt", ".mp4",
               ".webm", ".mp3", ".m4a", ".ogg", ".wav"}
single_files = root_files | {"rehber/ses-kaynagi.txt"}
missing = sorted(p for p in root_files - {"PIKAS_Model_Serisi.csv"} if not (dist/p).is_file())
if missing:
    parser.error("Missing app shell: " + ", ".join(missing))
paths = []
version = hashlib.sha256(template.encode())
for file in sorted(dist.rglob("*")):
    if not file.is_file() or file.is_symlink():
        continue
    name = file.relative_to(dist)
    if any(p.startswith(".") for p in name.parts):
        continue
    path = name.as_posix()
    if path not in single_files and not (name.parts[0] in approved_dirs and file.suffix.lower() in static_exts):
        continue
    data = file.read_bytes()
    version.update(path.encode() + b"\0" + hashlib.sha256(data).digest())
    paths.append("./" + quote(path))
worker = template.replace("__PK_VERSION__",json.dumps(version.hexdigest()[:20])).replace(
    "__PK_FILES__",json.dumps(paths, ensure_ascii=True, separators=(",", ":")))
out = dist/"sw.js"
out.write_text(worker)
print(f"{out} : {len(paths)} assets, release {version.hexdigest()[:20]}")
