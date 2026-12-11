"""Bulk tools for The Vault. Standard library only.

  python scripts/vault_import.py invite members.csv
      Invite the 5 members (CSV columns: email,artist). Needs SUPABASE_SERVICE_ROLE_KEY.

  python scripts/vault_import.py scan "D:/Music/Chain Gang" [--out manifest.csv]
      List every song file in a folder (and its sub-folders) into a CSV you can edit:
      title, artists, status, version, project, version_of, bandlab_url.

  python scripts/vault_import.py upload manifest.csv
      Upload every row as the member you sign in as. Safe to re-run: rows already
      uploaded are listed in imported.json next to the manifest and skipped.

Settings come from environment variables or the app's .env.local:
  VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VAULT_EMAIL (optional, else asked).
"""
from __future__ import annotations

import argparse
import csv
import getpass
import json
import os
import re
import struct
import sys
import urllib.error
import urllib.request
from pathlib import Path

ARTISTS = {"chaingang": "ChainGang", "prxme": "Prxme!", "tony": "Tony", "fkh": "FKH", "xaba": "Xaba", "masi": "MASi"}
MEMBERS = [a for a in ARTISTS if a != "chaingang"]
STATUSES = ["released", "unreleased", "demo", "snippet", "beat"]
AUDIO_TYPES = {".m4a": "audio/mp4", ".mp4": "audio/mp4", ".aac": "audio/aac", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".flac": "audio/flac"}
BANDLAB = re.compile(r"^https://([a-z0-9-]+\.)*bandlab\.com(/\S*)?$")
COLUMNS = ["file", "title", "artists", "status", "version", "project", "version_of", "bandlab_url"]
APP_DIR = Path(__file__).resolve().parent.parent


# --------------------------------------------------------------------------- config
def setting(name: str) -> str | None:
    if os.environ.get(name):
        return os.environ[name]
    env_file = APP_DIR / ".env.local"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            key, _, value = line.partition("=")
            if key.strip() == name:
                return value.strip().strip('"')
    return None


def need(name: str) -> str:
    value = setting(name)
    if not value:
        sys.exit(f"Missing {name}. Set it as an environment variable or in .env.local.")
    return value


# --------------------------------------------------------------------------- http
def request(method: str, url: str, headers: dict, body: bytes | dict | None = None):
    data = json.dumps(body).encode() if isinstance(body, dict) else body
    if isinstance(body, dict):
        headers = {**headers, "Content-Type": "application/json"}
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=300) as res:
            raw = res.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as err:
        detail = err.read().decode(errors="replace")
        try:
            detail = json.loads(detail).get("error") or json.loads(detail).get("message") or detail
        except (ValueError, AttributeError):
            pass
        raise RuntimeError(f"{method} {url.split('?')[0]} failed ({err.code}): {detail}") from None


# --------------------------------------------------------------------------- m4a tags
def _atoms(data: bytes, start: int, end: int):
    i = start
    while i + 8 <= end:
        size, kind = struct.unpack(">I4s", data[i : i + 8])
        header = 8
        if size == 1:
            size = struct.unpack(">Q", data[i + 8 : i + 16])[0]
            header = 16
        elif size == 0:
            size = end - i
        if size < header:
            return
        yield kind, i + header, i + size
        i += size


def _find(data: bytes, path: list[bytes], start: int = 0, end: int | None = None):
    end = len(data) if end is None else end
    for kind, body, stop in _atoms(data, start, end):
        if kind == path[0]:
            if len(path) == 1:
                return body, stop
            inner = body + 4 if kind == b"meta" else body  # meta has 4 bytes of version/flags
            found = _find(data, path[1:], inner, stop)
            if found:
                return found
    return None


def read_m4a(path: Path) -> dict:
    """Title, artist, duration and embedded cover from an M4A file, where present."""
    data = path.read_bytes()
    info: dict = {}
    mvhd = _find(data, [b"moov", b"mvhd"])
    if mvhd:
        body = mvhd[0]
        if data[body] == 1:
            scale, length = struct.unpack(">IQ", data[body + 20 : body + 32])
        else:
            scale, length = struct.unpack(">II", data[body + 12 : body + 20])
        if scale:
            info["duration"] = round(length / scale, 2)
    ilst = _find(data, [b"moov", b"udta", b"meta", b"ilst"])
    if ilst:
        for kind, body, stop in _atoms(data, *ilst):
            payload = _find(data, [b"data"], body, stop)
            if not payload:
                continue
            value = data[payload[0] + 8 : payload[1]]  # skip type + locale
            if kind == b"\xa9nam":
                info["title"] = value.decode("utf-8", "replace").strip()
            elif kind == b"\xa9ART":
                info["artist"] = value.decode("utf-8", "replace").strip()
            elif kind == b"covr" and value:
                info["cover"] = (value, "image/png" if value[:4] == b"\x89PNG" else "image/jpeg")
    return info


def read_wav_duration(path: Path) -> float | None:
    with path.open("rb") as f:
        head = f.read(64)
    if head[:4] != b"RIFF" or head[8:12] != b"WAVE":
        return None
    byte_rate = struct.unpack("<I", head[28:32])[0]
    return round((path.stat().st_size - 44) / byte_rate, 2) if byte_rate else None


def file_info(path: Path) -> dict:
    try:
        if path.suffix.lower() in (".m4a", ".mp4"):
            return read_m4a(path)
        if path.suffix.lower() == ".wav":
            return {"duration": read_wav_duration(path)}
    except (OSError, struct.error, IndexError):
        pass
    return {}


# --------------------------------------------------------------------------- helpers
def title_from_filename(name: str) -> str:
    stem = Path(name).stem
    stem = re.sub(r"^\d+[\s._-]+", "", stem)
    stem = re.sub(r"^.+?\s+-\s+", "", stem)
    return stem.replace("_", " ").strip()[:120]


def guess_artists(*texts: str) -> list[str]:
    found = []
    for text in texts:
        low = (text or "").lower()
        for key, name in ARTISTS.items():
            if re.search(rf"(?<![a-z]){re.escape(name.lower().rstrip('!'))}(?![a-z])", low) and key not in found:
                found.append(key)
    if "chain gang" in " ".join(t.lower() for t in texts if t) and "chaingang" not in found:
        found.append("chaingang")
    return found


def parse_artists(cell: str) -> list[str]:
    by_name = {name.lower(): key for key, name in ARTISTS.items()}
    out = []
    for part in re.split(r"[;,/&]+", cell):
        part = part.strip().lower()
        if not part:
            continue
        key = part if part in ARTISTS else by_name.get(part) or by_name.get(part + "!")
        if not key:
            raise ValueError(f"unknown artist '{part}' (use: {', '.join(ARTISTS.values())})")
        if key not in out:
            out.append(key)
    if not out:
        raise ValueError("no artists")
    return out


# --------------------------------------------------------------------------- commands
def cmd_scan(folder: str, out: str) -> None:
    root = Path(folder)
    if not root.is_dir():
        sys.exit(f"Not a folder: {folder}")
    files = sorted(p for p in root.rglob("*") if p.suffix.lower() in AUDIO_TYPES)
    rows = []
    for path in files:
        info = file_info(path)
        artists = guess_artists(info.get("artist", ""), path.stem, path.parent.name)
        rows.append({
            "file": str(path.resolve()),
            "title": info.get("title") or title_from_filename(path.name),
            "artists": ", ".join(ARTISTS[a] for a in artists),
            "status": "unreleased",
            "version": "",
            "project": path.parent.name if path.parent != root else "",
            "version_of": "",
            "bandlab_url": "",
        })
    with open(out, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    missing = sum(1 for r in rows if not r["artists"])
    print(f"Found {len(rows)} songs. Wrote {out}.")
    if missing:
        print(f"{missing} rows have no artist yet: fill the 'artists' column before uploading.")
    print("Check titles, artists and status, then run: upload " + out)


def cmd_invite(csv_path: str) -> None:
    url = need("VITE_SUPABASE_URL").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not key:
        sys.exit("Set SUPABASE_SERVICE_ROLE_KEY in this terminal only (never in .env.local or the app).")
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    with open(csv_path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            email, artist = row["email"].strip(), row["artist"].strip().lower().rstrip("!")
            if artist not in MEMBERS:
                print(f"skip {email}: artist must be one of {', '.join(ARTISTS[m] for m in MEMBERS)}")
                continue
            try:
                request("POST", f"{url}/auth/v1/invite", headers, {"email": email, "data": {"artist": artist}})
                print(f"invited {email} as {ARTISTS[artist]}")
            except RuntimeError as err:
                print(f"failed {email}: {err}")


class Session:
    def __init__(self) -> None:
        self.url = need("VITE_SUPABASE_URL").rstrip("/")
        self.anon = need("VITE_SUPABASE_ANON_KEY")
        self.email = setting("VAULT_EMAIL") or input("Vault email: ").strip()
        self.password = getpass.getpass("Vault password: ")
        self.sign_in()

    def sign_in(self) -> None:
        res = request("POST", f"{self.url}/auth/v1/token?grant_type=password", {"apikey": self.anon},
                      {"email": self.email, "password": self.password})
        self.token = res["access_token"]
        self.user_id = res["user"]["id"]

    @property
    def headers(self) -> dict:
        return {"apikey": self.anon, "Authorization": f"Bearer {self.token}"}

    def call(self, method: str, path: str, body=None, extra: dict | None = None):
        try:
            return request(method, f"{self.url}{path}", {**self.headers, **(extra or {})}, body)
        except RuntimeError as err:
            if "(401)" not in str(err):
                raise
            self.sign_in()  # token expired during a long import
            return request(method, f"{self.url}{path}", {**self.headers, **(extra or {})}, body)


def cmd_upload(manifest: str) -> None:
    manifest_path = Path(manifest)
    log_path = manifest_path.with_name("imported.json")
    done: dict = json.loads(log_path.read_text(encoding="utf-8")) if log_path.exists() else {}
    with open(manifest_path, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    # Check every row before uploading anything.
    problems, plan = [], []
    for n, row in enumerate(rows, start=2):
        path = Path(row["file"])
        if str(path) in done:
            continue
        try:
            if not path.is_file():
                raise ValueError("file not found")
            if path.suffix.lower() not in AUDIO_TYPES:
                raise ValueError("unsupported file type")
            title = row["title"].strip()
            if not 1 <= len(title) <= 120:
                raise ValueError("title must be 1-120 characters")
            artists = parse_artists(row["artists"])
            status = row["status"].strip().lower() or "unreleased"
            if status not in STATUSES:
                raise ValueError(f"status must be one of {', '.join(STATUSES)}")
            link = row.get("bandlab_url", "").strip()
            if link and not BANDLAB.match(link):
                raise ValueError("bandlab_url must start with https://www.bandlab.com")
            plan.append((path, title, artists, status, row))
        except ValueError as err:
            problems.append(f"row {n} ({path.name}): {err}")
    if problems:
        print("Fix these rows first:\n  " + "\n  ".join(problems))
        sys.exit(1)
    if not plan:
        print("Nothing new to upload.")
        return

    session = Session()
    existing = session.call("GET", "/rest/v1/songs?select=id,title,parent_id") or []
    roots = {s["title"].lower(): s["id"] for s in existing if not s["parent_id"]}
    print(f"Uploading {len(plan)} songs as {session.email}…")
    for i, (path, title, artists, status, row) in enumerate(plan, start=1):
        info = file_info(path)
        items = [{"kind": "audio", "contentType": AUDIO_TYPES[path.suffix.lower()]}]
        if "cover" in info:
            items.append({"kind": "cover", "contentType": info["cover"][1]})
        signed = session.call("POST", "/functions/v1/vault-files", {"action": "upload", "items": items})["items"]
        request("PUT", signed[0]["url"], {"Content-Type": items[0]["contentType"]}, path.read_bytes())
        cover_key = None
        if len(signed) > 1:
            request("PUT", signed[1]["url"], {"Content-Type": items[1]["contentType"]}, info["cover"][0])
            cover_key = signed[1]["key"]
        parent = roots.get(row.get("version_of", "").strip().lower()) if row.get("version_of", "").strip() else None
        song = {
            "title": title,
            "artists": artists,
            "status": status,
            "version": row.get("version", "").strip() or None,
            "project": row.get("project", "").strip() or None,
            "bandlab_url": row.get("bandlab_url", "").strip() or None,
            "parent_id": parent,
            "audio_key": signed[0]["key"],
            "cover_key": cover_key,
            "duration": info.get("duration"),
        }
        created = session.call("POST", "/rest/v1/songs", song, {"Prefer": "return=representation"})[0]
        if not parent:
            roots.setdefault(title.lower(), created["id"])
        done[str(path)] = created["id"]
        log_path.write_text(json.dumps(done, indent=2), encoding="utf-8")
        print(f"[{i}/{len(plan)}] {title}")
    print("Done.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    scan = sub.add_parser("scan")
    scan.add_argument("folder")
    scan.add_argument("--out", default="manifest.csv")
    sub.add_parser("upload").add_argument("manifest")
    sub.add_parser("invite").add_argument("members")
    args = parser.parse_args()
    try:
        if args.command == "scan":
            cmd_scan(args.folder, args.out)
        elif args.command == "upload":
            cmd_upload(args.manifest)
        else:
            cmd_invite(args.members)
    except RuntimeError as err:
        sys.exit(str(err))


if __name__ == "__main__":
    main()
