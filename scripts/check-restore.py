"""Restore a release offline and compare it with the reviewed export."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

root = Path.cwd()
archive = Path(sys.argv[1])
manifest = json.loads((root / ".openai/hosting.json").read_text())
expected = {p.relative_to(root / "out").as_posix(): p for p in
            (root / "out").rglob("*") if p.is_file()}
if not {"index.html", "_headers", "sitemap.xml", "robots.txt"} <= expected.keys():
    raise SystemExit("Missing export baseline")

with tempfile.TemporaryDirectory() as tmp, tarfile.open(archive) as tar:
    dest = Path(tmp) / "out"
    seen = set()
    prefix = "dist/" if "dist/.openai/hosting.json" in tar.getnames() else "out/"
    metadata = ("dist/" if prefix == "dist/" else "") + ".openai/hosting.json"
    manifest["static"]["directory"] = prefix.rstrip("/")
    for entry in tar:
        if entry.isdir():
            continue
        if not entry.isfile() or entry.name in seen:
            raise SystemExit("Unexpected archive member or duplicate")
        seen.add(entry.name)
        if entry.name == metadata:
            if entry.size > 65536 or json.load(tar.extractfile(entry)) != manifest:
                raise SystemExit("Wrong hosting manifest")
            continue
        name = entry.name.removeprefix(prefix)
        if not entry.name.startswith(prefix) or name not in expected:
            raise SystemExit("Unexpected release path")
        baseline = expected[name]
        if entry.size != baseline.stat().st_size:
            raise SystemExit("File size mismatch: " + name)
        data = tar.extractfile(entry).read()
        if data != baseline.read_bytes():
            raise SystemExit("File contents mismatch: " + name)
        target = dest / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    if seen != {metadata} | {prefix + name for name in expected}:
        raise SystemExit("Incomplete release")
    for name in ("site-content.tsx", "referral-programme.tsx"):
        source = Path("src/app") / name
        (Path(tmp) / source).parent.mkdir(parents=True, exist_ok=True)
        (Path(tmp) / source).write_bytes(source.read_bytes())
    for check in ("check-export.mjs", "check-security.mjs"):
        subprocess.run(["node", root / "scripts" / check], cwd=tmp, check=True)
    print("Offline restore verified:", len(expected), "assets and hosting manifest")
    print("SHA256", hashlib.sha256(archive.read_bytes()).hexdigest())
