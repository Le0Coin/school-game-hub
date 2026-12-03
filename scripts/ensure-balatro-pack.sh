#!/usr/bin/env bash
# Ensure data/balatro/play.html exists (TurboWarp HTML pack of Scratch #1208252788).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/data/balatro/play.html"
mkdir -p "$(dirname "$DEST")"
if [[ -f "$DEST" && $(stat -c%s "$DEST" 2>/dev/null || echo 0) -gt 1000000 ]]; then
  echo "Balatro pack already present: $DEST"
  exit 0
fi
if [[ -f /tmp/scratch-balatro/packed.html ]]; then
  cp /tmp/scratch-balatro/packed.html "$DEST"
  echo "Copied from /tmp/scratch-balatro/packed.html"
  exit 0
fi
if [[ -f /tmp/scratch-balatro/packed.html.gz ]]; then
  gunzip -c /tmp/scratch-balatro/packed.html.gz > "$DEST"
  echo "Decompressed from /tmp/scratch-balatro/packed.html.gz"
  exit 0
fi
echo "Missing Balatro pack. Build one with TurboWarp packager for Scratch project 1208252788,"
echo "then save the HTML to: $DEST"
exit 1
