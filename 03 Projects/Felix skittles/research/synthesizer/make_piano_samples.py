#!/usr/bin/env python3
"""Pack 12 Salamander piano notes into one classic script, so a page opened by double-click can use them.

Usage: python3 make_piano_samples.py <folder of *v8.mp3 files>
Source: npm @audio-samples/piano-mp3-velocity8 1.0.5 (folder package/audio).
"""
import base64, json, pathlib, sys

NOTES = ["C3", "D#3", "F#3", "A3", "C4", "D#4", "F#4", "A4", "C5", "D#5", "F#5", "A5"]
src = pathlib.Path(sys.argv[1])
data = {n: "data:audio/mpeg;base64," + base64.b64encode((src / f"{n}v8.mp3").read_bytes()).decode() for n in NOTES}
out = pathlib.Path(__file__).parent / ".." / ".." / "vendor" / "salamander" / "piano_samples.js"
out.write_text(
    "// Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0 (see CREDITS.md). 12 notes, unchanged mp3 data.\n"
    "// Made by make_piano_samples.py. Do not edit by hand.\n"
    "window.PIANO_SAMPLES = " + json.dumps(data, indent=0) + ";\n"
)
print(out, out.stat().st_size, "bytes")
