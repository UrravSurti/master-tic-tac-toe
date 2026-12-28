"""
Co-op Anything Flight Recorder for Master Tic-Tac-Toe
Records match events, client-side predicted states, and server authoritative states.
Verifies zero desync across all participating clients.
"""

import sys
import json
import hashlib
import time
from typing import List, Dict, Any, Optional

class FlightRecorder:
    def __init__(self, room_id: str, mode: str = "ultimate"):
        self.room_id = room_id
        self.mode = mode
        self.frames: List[Dict[str, Any]] = []
        self.start_time = time.time()
        self.desync_found = False

    def log_frame(self, 
                  event_type: str, 
                  player_id: str, 
                  move: Optional[Dict[str, Any]], 
                  client_hash: str, 
                  server_hash: str,
                  ply_index: int):
        
        match = (client_hash == server_hash)
        if not match:
            self.desync_found = True

        frame = {
            "ply": ply_index,
            "timestamp_ms": int((time.time() - self.start_time) * 1000),
            "event": event_type,
            "player": player_id,
            "move": move,
            "client_hash": client_hash,
            "server_hash": server_hash,
            "in_sync": match
        }
        self.frames.append(frame)
        return match

    def verify_trace(self) -> Dict[str, Any]:
        """Audits the full recording for desyncs or invariant violations."""
        total_frames = len(self.frames)
        desyncs = [f for f in self.frames if not f["in_sync"]]

        return {
            "room_id": self.room_id,
            "total_plies": total_frames,
            "clean_run": len(desyncs) == 0,
            "desync_count": len(desyncs),
            "desync_frames": desyncs
        }

    def export_cofr(self, filepath: str):
        """Exports recording in COFR (Co-op Flight Recorder) format."""
        with open(filepath, "w", encoding="utf-8") as f:
            json.dump({
                "header": {
                    "game": "Master Tic-Tac-Toe",
                    "mode": self.mode,
                    "recorded_at": self.start_time,
                    "room_id": self.room_id
                },
                "frames": self.frames
            }, f, indent=2)

if __name__ == "__main__":
    recorder = FlightRecorder("TEST-01", "ultimate")
    recorder.log_frame("MOVE", "X", {"boardIdx": 4, "cellIdx": 0}, "a1b2c3d4", "a1b2c3d4", 1)
    recorder.log_frame("MOVE", "O", {"boardIdx": 0, "cellIdx": 4}, "e5f6g7h8", "e5f6g7h8", 2)
    report = recorder.verify_trace()
    print("Flight Recorder Self-Test:", "PASS - Zero Desync" if report["clean_run"] else "FAIL")
