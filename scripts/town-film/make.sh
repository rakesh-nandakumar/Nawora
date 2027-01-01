#!/usr/bin/env bash
# The whole film, start to finish. ./make.sh [sound|picture|all]   (see README.md for the one-time set-up)
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p .build/vo .build/out; B=.build; PARTS=${PARTS:-3}
sound(){ python3 vo.py; python3 husses.py; python3 crowd.py; python3 timeline.py
  python3 score.py music & a=$!; python3 score.py sfx; wait $a; python3 score.py mix; }
picture(){ npx esbuild src/main.js --bundle --format=iife --outfile=$B/film.bundle.js --log-level=warning
  pids=(); for ((k=0;k<PARTS;k++)); do node render.mjs $k $PARTS $B/out & pids+=($!); done; for p in "${pids[@]}"; do wait $p; done
  for ((k=0;k<PARTS;k++)); do echo "file part$k.mkv"; done > $B/out/parts.txt
  ffmpeg -y -v error -f concat -safe 0 -i $B/out/parts.txt -i $B/vo/_mix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 17 -maxrate 14M -bufsize 28M \
    -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -shortest -movflags +faststart $B/nawora-town.mp4; echo "$PWD/$B/nawora-town.mp4"; }
case "${1:-all}" in sound) sound;; picture) picture;; all) sound; picture;; *) echo "make.sh [sound|picture|all]"; exit 1;; esac
