#!/usr/bin/env python3
"""
Baksa Subtitle Engine Companion
Created by ℒ Ottahen

SRT, WebVTT, and ASS/SSA parsing, encoding fallback detection,
timing offset shifting, and dual-subtitle merging utility.
"""

from __future__ import annotations

import argparse
import re
from dataclasses import dataclass
from pathlib import Path
from typing import List

TIME_RE = re.compile(r"(?P<h>\d+):(?P<m>\d{2}):(?P<s>\d{2})[,.](?P<ms>\d{2,3})")
ASS_TAG_RE = re.compile(r"\{[^}]*\}")


@dataclass
class Cue:
    start: float
    end: float
    text: str


def _to_seconds(token: str) -> float:
    match = TIME_RE.search(token.strip())
    if not match:
        return 0.0
    ms_raw = match.group("ms").ljust(3, "0")[:3]
    return (
        int(match.group("h")) * 3600
        + int(match.group("m")) * 60
        + int(match.group("s"))
        + int(ms_raw) / 1000.0
    )


def _format_srt(seconds: float) -> str:
    safe = max(0.0, seconds)
    hrs = int(safe // 3600)
    mins = int((safe % 3600) // 60)
    secs = int(safe % 60)
    ms = int(round((safe - int(safe)) * 1000))
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def load_text(path: Path) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return path.read_text(encoding=encoding)
        except UnicodeDecodeError:
            continue
    return path.read_text(encoding="utf-8", errors="replace")


def parse_srt_vtt(content: str) -> List[Cue]:
    cues: List[Cue] = []
    blocks = re.split(r"\r?\n\s*\r?\n", content.strip())
    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines or lines[0] == "WEBVTT":
            continue
        arrow_idx = next((i for i, ln in enumerate(lines) if "-->" in ln), -1)
        if arrow_idx == -1:
            continue
        start_str, end_str = lines[arrow_idx].split("-->", 1)
        body = "\n".join(lines[arrow_idx + 1 :])
        if body:
            cues.append(Cue(_to_seconds(start_str), _to_seconds(end_str), body))
    return cues


def parse_ass(content: str) -> List[Cue]:
    cues: List[Cue] = []
    for line in content.splitlines():
        if not line.startswith("Dialogue:"):
            continue
        parts = line[9:].split(",", 9)
        if len(parts) < 10:
            continue
        text = ASS_TAG_RE.sub("", parts[9]).replace("\\N", "\n").strip()
        if text:
            cues.append(Cue(_to_seconds(parts[1]), _to_seconds(parts[2]), text))
    return cues


def parse_file(path: Path) -> List[Cue]:
    text = load_text(path)
    if path.suffix.lower() in {".ass", ".ssa"}:
        return parse_ass(text)
    return parse_srt_vtt(text)


def shift_cues(cues: List[Cue], offset_sec: float) -> List[Cue]:
    return [
        Cue(max(0.0, c.start + offset_sec), max(0.1, c.end + offset_sec), c.text)
        for c in cues
    ]


def write_srt(cues: List[Cue], out_path: Path) -> None:
    blocks = [
        f"{idx}\n{_format_srt(c.start)} --> {_format_srt(c.end)}\n{c.text}"
        for idx, c in enumerate(cues, start=1)
    ]
    out_path.write_text("\n\n".join(blocks) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Baksa Subtitle Tool by ℒ Ottahen")
    parser.add_argument("input", type=Path, help="Input .srt, .vtt, or .ass file")
    parser.add_argument("--shift", type=float, default=0.0, help="Shift seconds (+/-)")
    parser.add_argument("--output", type=Path, required=True, help="Output .srt file")
    args = parser.parse_args()

    cues = shift_cues(parse_file(args.input), args.shift)
    write_srt(cues, args.output)
    print(f"Exported {len(cues)} cues to {args.output}")


if __name__ == "__main__":
    main()
