#!/usr/bin/env python3
"""
Baksa IPC Automation Client
Created by ℒ Ottahen
"""

from __future__ import annotations

import json
import socket
from pathlib import Path
from typing import Any, List


class BaksaClient:
    def __init__(self, socket_path: str = "/tmp/baksa.sock") -> None:
        self.socket_path = Path(socket_path)

    def send(self, command: List[Any]) -> dict[str, Any]:
        payload = json.dumps({"command": command}) + "\n"
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as sock:
            sock.connect(str(self.socket_path))
            sock.sendall(payload.encode("utf-8"))
            response = sock.recv(4096).decode("utf-8").strip()
            return json.loads(response) if response else {}

    def toggle_pause(self) -> dict[str, Any]:
        return self.send(["cycle", "pause"])

    def load_subtitle(self, subtitle_path: Path, secondary: bool = False) -> dict[str, Any]:
        flag = "cached" if secondary else "select"
        return self.send(["sub-add", str(subtitle_path), flag])

    def set_hwdec(self, mode: str) -> dict[str, Any]:
        return self.send(["set_property", "hwdec", mode])


if __name__ == "__main__":
    client = BaksaClient()
    print(client.send(["get_property", "media-title"]))
