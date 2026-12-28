# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["kokoro-onnx==0.6.1", "soundfile==0.14.0", "numpy"]
# ///
"""Records the voices of the coach with Kokoro, an open speech model that runs on this computer.

    uv run scripts/voice.py          records the sentences that are new and drops the ones nobody says any more
    uv run scripts/voice.py --all    records everything again
    python3 scripts/voice.py --check-checksums   checks pinned SHA-256 hashes against the GitHub release in SOURCE
    python3 scripts/voice.py --update-checksums  updates pinned SHA-256 hashes for the GitHub release in SOURCE

The model (340 MB) is downloaded once, to ~/.cache/one-bell-voices/model or the folder in KOKORO.
"""
import hashlib, io, json, os, re, struct, subprocess, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL = Path(os.environ.get("KOKORO", Path.home() / ".cache/one-bell-voices/model"))
SOURCE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
FILES = {
    "kokoro.onnx": ("kokoro-v1.0.onnx", "7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5"),
    "voices.bin": ("voices-v1.0.bin", "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"),
}
PACKS = {"heart": ("af_heart", 0.95), "heart-slow": ("af_heart", 0.8), "michael": ("am_michael", 0.95), "michael-slow": ("am_michael", 0.8)}
# A line that ends in ~2, ~3 or ~4 is another take of a word that comes up again and again. The model has no setting for
# intonation and says the same thing the same way every time, so a take borrows a little of a related voice, and of its pace.
TAKES = {
    "af_heart": {"2": ("af_sarah", 0.3, 1.0), "3": ("af_nicole", 0.3, 1.06), "4": ("af_bella", 0.35, 0.96)},
    "am_michael": {"2": ("am_fenrir", 0.3, 1.0), "3": ("am_onyx", 0.3, 1.06), "4": ("am_puck", 0.35, 0.96)},
}
WORKERS = max(1, min(3, (os.cpu_count() or 2) // 2))
kokoro = None


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify(path, expected):
    actual = sha256(path)
    if actual != expected:
        raise RuntimeError(f"Checksum mismatch for {path.name}: expected {expected}, got {actual}")


def ensure_model(model_dir=MODEL):
    model_dir.mkdir(parents=True, exist_ok=True)
    for name, (remote, expected) in FILES.items():
        target = model_dir / name
        if not target.exists():
            print(f"Downloading {remote}")
            part = model_dir / f"{name}.part"
            try:
                urllib.request.urlretrieve(SOURCE + remote, part)
                verify(part, expected)
            except BaseException:
                part.unlink(missing_ok=True)
                raise
            part.rename(target)
        else:
            verify(target, expected)


def release_tag(source=SOURCE):
    match = re.search(r"/releases/download/([^/]+)/$", source)
    if not match:
        raise RuntimeError(f"Cannot determine release tag from {source}")
    return match.group(1)


def upstream_checksums(tag):
    api = f"https://api.github.com/repos/thewh1teagle/kokoro-onnx/releases/tags/{tag}"
    req = urllib.request.Request(api, headers={"Accept": "application/vnd.github+json", "User-Agent": "one-bell-voice"})
    with urllib.request.urlopen(req, timeout=60) as response:
        release = json.loads(response.read().decode())
    assets = {a["name"]: a for a in release.get("assets", [])}
    out = {}
    for name, (remote, _) in FILES.items():
        asset = assets.get(remote)
        if not asset:
            raise RuntimeError(f"Release {tag} has no asset named {remote}")
        digest = asset.get("digest") or ""
        if digest.startswith("sha256:") and re.fullmatch(r"[0-9a-f]{64}", digest[7:]):
            out[name] = digest[7:]
        else:
            # Reason: older releases like model-files-v1.0 omit API digests, so stream and hash the asset directly.
            h = hashlib.sha256()
            with urllib.request.urlopen(asset["browser_download_url"], timeout=300) as dl:
                for chunk in iter(lambda: dl.read(1 << 20), b""):
                    h.update(chunk)
            out[name] = h.hexdigest()
    return out


def sync_checksums(update=False, path=Path(__file__)):
    tag = release_tag()
    actual = upstream_checksums(tag)
    text, wrong = path.read_text(), []
    for name, (remote, pinned) in FILES.items():
        right = actual[name]
        if pinned != right:
            wrong.append(f"{name} ({remote}): pinned {pinned}, {tag} has {right}")
            text = re.sub(
                rf'("{re.escape(name)}":\s*\("{re.escape(remote)}",\s*")[0-9a-f]{{64}}(")',
                rf"\g<1>{right}\g<2>",
                text,
            )
    if not wrong:
        print(f"All checksums match {tag}.")
        return
    if update:
        path.write_text(text)
        print(f"Updated checksums in {path.name} for {tag}.")
    else:
        raise SystemExit("\n".join([*wrong, "Fix: run python3 scripts/voice.py --update-checksums"]))


def start():
    global kokoro
    import onnxruntime
    from kokoro_onnx import Kokoro
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 2
    kokoro = Kokoro.from_session(onnxruntime.InferenceSession(str(MODEL / "kokoro.onnx"), options, providers=["CPUExecutionProvider"]), str(MODEL / "voices.bin"))


def record(job):
    import numpy as np
    import soundfile
    pack, line = job
    voice, speed = PACKS[pack]
    words, _, take = line.partition("~")
    text = words.replace("’", "'")
    if take:
        other, share, faster = TAKES[voice][take]
        voice, speed = kokoro.get_voice_style(voice) * (1 - share) + kokoro.get_voice_style(other) * share, speed * faster
    x, rate = kokoro.create(text if text[-1] in "!?." else f"{text}.", voice=voice, speed=speed, lang="en-us")
    # The same loudness for every sentence, and only a breath of silence around it.
    loud = np.flatnonzero(np.abs(x) > 0.01 * np.abs(x).max())
    x = x[max(0, loud[0] - rate // 50): loud[-1] + rate // 12]
    level = np.sqrt(np.mean(x[np.abs(x) > 0.05 * np.abs(x).max()] ** 2))
    x = x * min(0.16 / level, 0.95 / np.abs(x).max())
    out = io.BytesIO()
    soundfile.write(out, x, rate, format="MP3", subtype="MPEG_LAYER_III", bitrate_mode="CONSTANT", compression_level=0.75)
    return pack, line, out.getvalue()


def read(path):
    if not path.exists():
        return {}
    data = path.read_bytes()
    size = struct.unpack("<I", data[:4])[0]
    return {line: data[4 + size + at: 4 + size + at + n] for line, (at, n) in json.loads(data[4:4 + size]).items()}


def write(path, clips):
    index, at = {}, 0
    for line, clip in clips.items():
        index[line] = [at, len(clip)]
        at += len(clip)
    head = json.dumps(index, ensure_ascii=False, separators=(",", ":")).encode()
    path.write_bytes(struct.pack("<I", len(head)) + head + b"".join(clips.values()))


if __name__ == "__main__":
    if "--update-checksums" in sys.argv:
        sync_checksums(update=True)
        sys.exit(0)
    if "--check-checksums" in sys.argv:
        sync_checksums(update=False)
        sys.exit(0)
    ensure_model()
    lines = json.loads(subprocess.check_output(["node", ROOT / "scripts/lines.js"]))
    paths = {pack: ROOT / f"src/voice/{pack}.bin" for pack in PACKS}
    have = {pack: {} if "--all" in sys.argv else read(path) for pack, path in paths.items()}
    jobs = [(pack, line) for pack in PACKS for line in lines if line not in have[pack]]
    print(f"{len(lines)} sentences, {len(jobs)} recordings to make")
    if jobs:
        with ProcessPoolExecutor(WORKERS, initializer=start) as pool:
            for pack, line, clip in pool.map(record, jobs, chunksize=8):
                have[pack][line] = clip
    for pack, path in paths.items():
        write(path, {line: have[pack][line] for line in lines})
        print(f"{path.relative_to(ROOT)}: {path.stat().st_size / 1e6:.1f} MB")
