#!/bin/sh
# Lays the given stills out on one sheet: sheet.sh out.png columns 0030 0095 ...
cd "$(dirname "$0")/.build/stills" || exit 1; out=$1; cols=$2; shift 2; i=0; rm -rf ../sheet; mkdir ../sheet
for f in "$@"; do cp "$f.png" "../sheet/$(printf %03d $i).png"; i=$((i+1)); done
ffmpeg -v error -y -i ../sheet/%03d.png -vf "scale=${SW:-360}:-1,tile=${cols}x$(( (i + cols - 1) / cols )):padding=6:color=0x888888" -frames:v 1 "$out"
