#!/bin/sh
# macOS / Linux: serves this folder on http://localhost:8708/ (needs python3) and opens the game.
cd "$(dirname "$0")" || exit 1
( sleep 1; open "http://localhost:8708/" 2>/dev/null || xdg-open "http://localhost:8708/" ) &
exec python3 -m http.server 8708 --bind 127.0.0.1
