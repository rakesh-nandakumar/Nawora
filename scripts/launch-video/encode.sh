#!/bin/bash
# Joins the rendered segments, adds the score, and writes the finished films to launch/.
#   scripts/launch-video/encode.sh landscape|portrait
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; out="$here/../../launch"; mkdir -p "$out"; shape="$1"
name=nawora-launch-16x9; [ "$shape" = portrait ] && name=nawora-launch-9x16
ls "$here/.build/$shape"/seg-???.mkv | sed "s/.*/file '&'/" > "$here/.build/$shape.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$here/.build/$shape.txt" -i "$here/.build/score.wav" -map 0:v -map 1:a \
  -vf format=yuv420p -c:v libx264 -preset medium -crf 21 -maxrate 12M -bufsize 24M -profile:v high -g 120 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -af alimiter=limit=0.7:level=false:attack=2:release=60 -c:a aac -b:a 256k -shortest -movflags +faststart -metadata title="Nawora: it starts with one dot" "$out/$name.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration -show_entries format=size,duration -of compact "$out/$name.mp4"
