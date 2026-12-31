#!/bin/bash
# Joins picture and sound: finish.sh <film> <wide|tall> <folder> [voice.wav]
# Besides the film it makes the sound without and with the voice as files of their own, for adding music.
set -euo pipefail
name=$1; shape=$2; dir=$3; voice=${4:-}
here=$(cd "$(dirname "$0")" && pwd); base="$dir/$name-$shape"
long=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$base.silent.mp4")
"${PYTHON:-python3}" "$here/sound/effects.py" "$base.cues.json" "$long" "$base.effects.wav"
if [ -n "$voice" ]; then
  # The voice leads. The effects step back a little while it speaks.
  ffmpeg -v error -y -i "$voice" -i "$base.effects.wav" -filter_complex "
    [0]aformat=channel_layouts=stereo,volume=3.4dB,alimiter=limit=0.89:level=false,asplit[v][key];
    [1]volume=${EFFECTS:--9}dB[e];
    [e][key]sidechaincompress=threshold=0.05:ratio=2.5:attack=12:release=260[low];
    [v][low]amix=inputs=2:normalize=0,alimiter=limit=0.89:level=false" -ar 48000 "$base.sound.wav"
else
  ffmpeg -v error -y -i "$base.effects.wav" -af "volume=${EFFECTS:--4}dB,alimiter=limit=0.89:level=false" -ar 48000 "$base.sound.wav"
fi
ffmpeg -v error -y -i "$base.silent.mp4" -i "$base.sound.wav" -c:v copy -c:a aac -b:a 256k -movflags +faststart -shortest "$base.mp4"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate -show_entries format=duration,size -of csv=p=0 "$base.mp4"
