#!/bin/bash
# Renders every shot at 720x1280 (scaled up when graded). Safe to stop and run again: finished frames are kept.
#   PY=python ./render.sh <outdir> [samples]
cd "$(dirname "$0")" || exit 1
PY=${PY:-python3}; OUT=$1; SPP=${2:-8}; mkdir -p "$OUT"; bad=0
for s in enter tower load menu bridge popup sale still nightfall daybreak fast clear trusted nopop everyone end; do
  if "$PY" shots.py "$s" 720 1280 "$SPP" 1 "$OUT" > "$OUT/$s.log" 2>&1; then echo "$(date +%T) done $s"; else echo "$(date +%T) FAILED $s"; bad=1; fi
done
echo "ALL DONE bad=$bad"
