#!/usr/bin/env python3
"""Manual SFTP deployment for Sagolunden, read-only preview and no deletions.

Deploys the CONTENTS of app/ (the built static game: index.html,
assets/, icon.webp, .htaccess) to the sagolunden folder on One.com.
SFTP_ROOT is the sagolunden folder itself — the One.com subdomain
sagolunden.axenhorn.se points at that folder, so it is the webroot
and the app/ files land directly in it (there is no app/ subfolder
on the server). The source (src/, scripts/, index.html) is never
deployed; only the built files in app/ are.

NOT deployed: src/, scripts/, tests/, index.html (build entrypoint),
package.json, bun.lock, README.md, AGENTS.md, docs/, tasks/,
.github/, .git/ and node_modules/. No files are ever deleted.
"""
import base64
import hashlib
import os
import pathlib
import posixpath
import stat
import sys
import uuid

import paramiko

ROOT = os.environ.get("SFTP_ROOT", "")
# The built webroot: deploy its CONTENTS into SFTP_ROOT (not an app/ subfolder).
DEPLOY_DIR = pathlib.Path("app")
DEPLOY_DIRS = [DEPLOY_DIR]
# Verified host key used for the existing One.com deployment workflows.
EXPECTED = "SHA256:iDgAh/1dj9HyXk3nOztS6nK7jJI1IyR2uUrxDCF9kI8"
SKIP_DIRS = {"private", "vendor", "uploads", "node_modules", ".git"}
SKIP_NAMES = {"config.php", "config.php.example", "schema.sql", "README.md",
              "settings.php", "secrets.php", "credentials.json", ".env"}
SKIP_EXT = {".sql", ".log", ".bak", ".backup", ".zip", ".gz", ".sqlite", ".db"}
MODE = os.environ.get("DEPLOY_MODE", "preview")
CONFIRM = os.environ.get("DEPLOY_CONFIRM", "")
BACKUP = os.environ.get("BACKUP_CONFIRMED", "false")

if MODE not in {"preview", "publish"}:
    sys.exit("Invalid deployment mode")
if MODE == "publish" and (CONFIRM != "PUBLICERA SAGOLUNDEN" or BACKUP != "true"):
    sys.exit("Publication requires exact confirmation and backup acknowledgement")
if not ROOT:
    sys.exit("Missing SFTP_ROOT secret: the sagolunden folder on One.com (it is the webroot)")
for source in DEPLOY_DIRS:
    if not source.is_dir():
        sys.exit("Missing local directory: " + str(source))


class PinnedHost(paramiko.MissingHostKeyPolicy):
    def missing_host_key(self, client, hostname, key):
        fingerprint = "SHA256:" + base64.b64encode(hashlib.sha256(key.asbytes()).digest()).decode().rstrip("=")
        if key.get_name() != "ssh-ed25519" or fingerprint != EXPECTED:
            raise paramiko.SSHException("SSH server fingerprint mismatch")
        client.get_host_keys().add(hostname, key.get_name(), key)


def digest_remote(sftp, remote):
    digest = hashlib.sha256()
    with sftp.open(remote, "rb") as stream:
        while chunk := stream.read(65536):
            digest.update(chunk)
    return digest.digest()


def check_dir(sftp, directory):
    info = sftp.lstat(directory)
    if not stat.S_ISDIR(info.st_mode):
        raise RuntimeError("Expected real directory: " + directory)


def check_webroot(sftp):
    # One.com may expose the configured folder as a symlink.
    info = sftp.stat(ROOT)
    if not stat.S_ISDIR(info.st_mode):
        raise RuntimeError("Configured sagolunden folder is not a directory")


def ensure_dir(sftp, directory):
    if directory != ROOT and not directory.startswith(ROOT + "/"):
        raise RuntimeError("Directory outside configured sagolunden folder")
    check_webroot(sftp)
    parts = directory[len(ROOT):].strip("/").split("/") if directory != ROOT else []
    current = ROOT
    for part in parts:
        current = posixpath.join(current, part)
        try:
            check_dir(sftp, current)
        except FileNotFoundError:
            sftp.mkdir(current)
            check_dir(sftp, current)


files = []
for source in DEPLOY_DIRS:
    for path in source.rglob("*"):
        if path.is_symlink() or not path.is_file():
            continue
        # Strip the leading app/ so the built files land in SFTP_ROOT
        # itself (the subdomain webroot), not in an app/ subfolder.
        rel = path.relative_to(source)
        if any(part in SKIP_DIRS for part in rel.parts[:-1]):
            continue
        if rel.name in SKIP_NAMES or rel.suffix.lower() in SKIP_EXT:
            continue
        # app/.htaccess IS deployed: it redirects the .se address to
        # sagolunden.axenhorn.app (except via the Cloudflare proxy).
        files.append((rel.as_posix(), path))
if not files or len(files) > 400:
    sys.exit("Unexpected file count; stopping")

client = paramiko.SSHClient()
client.load_system_host_keys()
client.set_missing_host_key_policy(PinnedHost())
try:
    client.connect(hostname=os.environ["SFTP_HOST"], username=os.environ["SFTP_USER"],
                   password=os.environ["SFTP_PASSWORD"], port=22, timeout=12,
                   look_for_keys=False, allow_agent=False)
    sftp = client.open_sftp()
    try:
        check_webroot(sftp)
        actions = []
        for rel, path in sorted(files):
            remote = posixpath.join(ROOT, rel)
            current = ROOT
            for part in rel.split("/")[:-1]:
                current = posixpath.join(current, part)
                try:
                    check_dir(sftp, current)
                except FileNotFoundError:
                    break
            try:
                info = sftp.lstat(remote)
                if not stat.S_ISREG(info.st_mode):
                    raise RuntimeError("Refusing non-regular target: " + rel)
                if digest_remote(sftp, remote) != hashlib.sha256(path.read_bytes()).digest():
                    actions.append(("UPDATE", rel, path, remote))
            except FileNotFoundError:
                actions.append(("ADD", rel, path, remote))
        for action, rel, _, _ in actions:
            print(action, rel)
        print("Files compared:", len(files), "Changes:", len(actions))
        if MODE == "preview":
            print("DRY RUN ONLY: no remote changes")
        else:
            # Backups are performed independently, not by this script.
            for action, rel, path, remote in actions:
                ensure_dir(sftp, posixpath.dirname(remote))
                try:
                    info = sftp.lstat(remote)
                    if not stat.S_ISREG(info.st_mode):
                        raise RuntimeError("Unsafe target changed: " + rel)
                except FileNotFoundError:
                    if action != "ADD":
                        raise RuntimeError("Target disappeared: " + rel)
                temp = remote + ".deploy-" + uuid.uuid4().hex + ".tmp"
                try:
                    with sftp.open(temp, "wb") as out, path.open("rb") as inp:
                        while chunk := inp.read(65536):
                            out.write(chunk)
                    if digest_remote(sftp, temp) != hashlib.sha256(path.read_bytes()).digest():
                        raise RuntimeError("Upload checksum mismatch: " + rel)
                    sftp.posix_rename(temp, remote)
                    print("PUBLISHED", rel)
                finally:
                    try:
                        sftp.remove(temp)
                    except IOError:
                        pass
            print("Publication complete; no remote files deleted")
    finally:
        sftp.close()
finally:
    client.close()
