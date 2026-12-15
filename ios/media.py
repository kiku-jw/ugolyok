"""Copy only artwork, cutaways and game audio. Do not ship the web player."""
import json
from pathlib import Path
import struct
import sys


def extract(archive, destination):
    destination.mkdir(parents=True, exist_ok=True)
    with archive.open('rb') as src:
        size, = struct.unpack('<I', src.read(4))
        manifest = json.loads(src.read(size))
        seen = set()
        for name, length in manifest:
            if not name or Path(name).name != name or length <= 0:
                raise ValueError('Invalid archive entry')
            content = src.read(length)
            if len(content) != length:
                raise ValueError('Incomplete game data')
            if name == 'fire.wasm':
                continue
            if name == 'audio':
                name = 'audio.json'
            if Path(name).suffix not in {'.webp', '.mp4', '.mp3', '.json'} or name in seen:
                raise ValueError('Unexpected resource ' + name)
            seen.add(name)
            (destination / name).write_bytes(content)
        if src.read(1) or not {'grill.webp', 'audio.mp3', 'audio.json', 'plate.mp4', 'yard4.webp'} <= seen:
            raise ValueError('Unexpected game archive')


if __name__ == '__main__':
    extract(Path(sys.argv[1]), Path(sys.argv[2]))
