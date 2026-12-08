#!/usr/bin/env python3
"""Rebuild the Trivia Studio repo from parts/ using manifest.json (standard library only).

Run from anywhere:
  python reassemble.py              rebuilds into ./restored next to this script
  python reassemble.py OUT_FOLDER   rebuilds into OUT_FOLDER (must be new or empty)
  python reassemble.py --check      verifies every checksum, writes nothing
"""
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def part_paths(entry):
    rel = entry["path"]
    if rel.startswith(("/", "\\")) or ":" in rel or ".." in rel.replace("\\", "/").split("/"):
        raise ValueError(f"unsafe path in manifest: {rel}")
    return [os.path.join(HERE, "parts", *rel.split("/")[:-1], rel.split("/")[-1] + f".part{i:02d}")
            for i in range(1, entry["parts"] + 1)]


def main(argv):
    check = "--check" in argv
    args = [a for a in argv if a != "--check"]
    out = os.path.abspath(args[0]) if args else os.path.join(HERE, "restored")
    if not check:
        if os.path.normcase(out) == os.path.normcase(HERE):
            sys.exit("Choose an output folder other than this backup folder.")
        if os.path.isdir(out) and os.listdir(out):
            sys.exit(f"{out} is not empty; choose a new or empty folder.")

    with open(os.path.join(HERE, "manifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)

    # Pass 1: join and verify everything in memory. Nothing is written unless every file passes.
    failed, good = [], []
    for entry in manifest["files"]:
        try:
            data = b"".join(open(p, "rb").read() for p in part_paths(entry))
        except (OSError, ValueError) as e:
            failed.append(f"{entry['path']}: {e}")
            continue
        if len(data) != entry["bytes"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
            failed.append(f"{entry['path']}: size or SHA-256 does not match the manifest")
            continue
        good.append((entry, data))
        print(f"ok  {entry['path']}  ({entry['parts']} part{'s' if entry['parts'] > 1 else ''})")

    if failed:
        print("\nFAILED (nothing was written):", *failed, sep="\n  ")
        sys.exit(1)

    # Pass 2: write.
    if not check:
        for entry, data in good:
            dest = os.path.join(out, *entry["path"].split("/"))
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(dest, "wb") as f:
                f.write(data)
    n = len(manifest["files"])
    print(f"\nOK: {n} files verified" if check else f"\nOK: {n} files restored and verified in {out}")


if __name__ == "__main__":
    main(sys.argv[1:])
