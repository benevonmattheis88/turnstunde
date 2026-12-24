#!/bin/zsh
# Rendert eine Übung räumlich (Blender) und legt Film und Standbild in medien/ ab.  Aufruf: ./alles.sh rudern
set -e
HIER=${0:A:h}; NAME=$1; ARBEIT=$(mktemp -d)
B=(/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python "$HIER/koerper.py" -- $NAME "$ARBEIT")
N=$(cd "$HIER" && uv run --no-project --with numpy python -c "import pose,sys; print(pose.UEBUNG[sys.argv[1]]['dauer']*pose.FPS)" $NAME)
# Zwei Hälften gleichzeitig, das geht schneller und lastet den Mac nicht aus.
$B $(seq -s, 0 $((N/2-1)) | sed 's/,$//') > "$ARBEIT/a.txt" 2>&1 & A=$!
$B $(seq -s, $((N/2)) $((N-1)) | sed 's/,$//') > "$ARBEIT/b.txt" 2>&1 & C=$!
wait $A || { tail -20 "$ARBEIT/a.txt"; exit 1; }
wait $C || { tail -20 "$ARBEIT/b.txt"; exit 1; }
ffmpeg -v error -y -f lavfi -i color=c=0xe2e8e6:s=960x720:r=30 -framerate 30 -i "$ARBEIT/%04d.png" -filter_complex "[0][1]overlay=shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset slow -crf 20 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart "$HIER/../../medien/$NAME.mp4"
ffmpeg -v error -y -i "$HIER/../../medien/$NAME.mp4" -frames:v 1 -q:v 3 "$HIER/../../medien/$NAME.jpg"
rm -rf "$ARBEIT"
