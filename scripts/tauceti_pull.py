"""Brings Tau Ceti HIIT over from its own repository.

    python scripts/tauceti_pull.py [checkout]

The app is written in the repository tau-ceti-hiit. Atrium carries a copy of
two of its files: the page the hub serves, and the module that keeps this PC's
training log. This script takes both from the last commit there (from GitHub,
or from the checkout it is given) and notes in `static/tauceti/source.json`
which commit that was and what the files' hashes are. `tests/test_tauceti.py`
holds the copies to that note, so a change made here by mistake shows.

The training log in `state/tauceti/` is not touched. After a change to
tauceti.py the hub has to be started again; the page needs a reload only.
"""

import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

REPOSITORY = "https://github.com/Americium3/tau-ceti-hiit"
ROOT = Path(__file__).resolve().parents[1]
FILES = {"index.html": "static/tauceti/index.html", "tauceti.py": "tauceti.py"}
NOTE = ROOT / "static" / "tauceti" / "source.json"


def git(*args: str, at: Path) -> bytes:
    return subprocess.run(["git", "-C", str(at), *args], check=True, stdout=subprocess.PIPE).stdout


def take(source: Path) -> None:
    commit = git("rev-parse", "HEAD", at=source).decode().strip()
    note = {"repository": REPOSITORY, "commit": commit, "sha256": {}}
    # as committed, so nothing half done and no Windows line endings come along
    blobs = {here: git("show", f"HEAD:{there}", at=source) for there, here in FILES.items()}
    for here, blob in blobs.items():
        target = ROOT / here
        same = target.exists() and target.read_bytes().replace(b"\r\n", b"\n") == blob
        if not same:
            target.write_bytes(blob)
        note["sha256"][here] = hashlib.sha256(blob).hexdigest()
        print(f"{'same   ' if same else 'changed'}  {here}")
    NOTE.write_text(json.dumps(note, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"at commit {commit[:7]}")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        take(Path(sys.argv[1]))
    else:
        with tempfile.TemporaryDirectory() as tmp:
            git("clone", "--quiet", "--depth", "1", REPOSITORY, "app", at=Path(tmp))
            take(Path(tmp) / "app")
