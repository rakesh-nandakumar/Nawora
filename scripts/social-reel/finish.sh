#!/bin/sh
# Joins picture and sound into the file to post, and saves a cover picture.
set -e
cd "$(dirname "$0")"; out=../../social; mkdir -p $out
x264="-c:v libx264 -preset slow -profile:v high -level 4.2 -b:v 7700k -maxrate 14M -bufsize 20M -pix_fmt yuv420p -g 60 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv"
ffmpeg -y -loglevel error -i .build/video.mp4 $x264 -pass 1 -passlogfile .build/pass -an -f null -
# TNS and PNS stay off: with them on, ffmpeg's AAC encoder adds a loud pop at 21 s that is not in the mix.
ffmpeg -y -loglevel error -i .build/video.mp4 -i .build/mix.wav -map 0:v -map 1:a $x264 -pass 2 -passlogfile .build/pass \
	-c:a aac -b:a 320k -aac_tns 0 -aac_pns 0 -ar 48000 -shortest -movflags +faststart $out/nawora-innovations-circle-reel.mp4
node render.mjs --at 27.9 .build/cover >/dev/null && cp .build/cover/27.90.jpg $out/nawora-innovations-circle-reel-cover.jpg
ls -la $out
