# Master Tic-Tac-Toe • Strategic 9x9 Grid

A competitive, highly tactical board game engine for Master (Ultimate) Tic-Tac-Toe featuring automated match analysis, tactical evaluation, algorithmic AI engines, live netplay with state-sync integrity, and automated QA tools inspired by [coop-anything](https://github.com/cranebeaker/coop-anything).

---

## 🎮 The Master Game Rules (9x9 Grid)

- The game consists of a **3x3 macro-grid**, where each square contains a **3x3 sub-board** (81 total cells).
- **The Routing Rule**: Where a player places their mark within a sub-board dictates the exact sub-board their opponent must play in next.
- **Free Move Rule**: If an assigned sub-board is already won or full, the player is awarded a free move and can target any unresolved sub-board across the entire grid.
- **Winning the Match**: Claiming 3 sub-boards in a row, column, or diagonal across the macro-grid wins the match.

---

## 🌟 Core Features

### 1. Game Modes
- **AI Engines**: Play against distinct algorithmic models:
  - **Core-Alpha (Rating 450)**: Level 1 heuristic evaluation model.
  - **Sentinel-9 (Rating 950)**: Tactical pattern-matching agent.
  - **Vanguard-X (Rating 1550)**: Macro-grid sub-board routing strategist.
  - **Apex-Zero (Rating 2250)**: Deep alpha-beta tree search engine.
- **Live Online Multiplayer**: Instant room code creation, link sharing, live turn synchronization, and low-latency netplay.
- **Tactical Situations / Puzzles**: Tactical training puzzles ("Macro Line Checkmate", "Sub-Board Redirection", "Center Board Fork", "Critical Sector Defense") with hint support and personal rating tracking.
- **Analysis Board & Sandbox**: Free-form exploration mode with real-time heuristic evaluations and optimal move recommendations.
- **Pass & Play**: Local hotseat mode with board flipping.

### 2. Match Analysis & Accuracy
- **Precision Metric**: Calculates tactical accuracy percentages for both players based on win-probability retention.
- **Move Classifications**: Brilliant (`!!`), Optimal (`★`), Strong (`✓`), Solid (`●`), Standard Opening (`📖`), Inaccuracy (`?!`), Mistake (`?`), Blunder (`??`), and Missed Opportunity (`✕`).
- **Advantage Chart**: Interactive SVG curve plotting advantage progression from opening to endgame.
- **Tactical Walkthrough**: Move-by-move reviewer with positional commentary.

### 3. Digital Clocks & Themes
- Preset time controls: Bullet (1|1), Blitz (3|2), Blitz (5|0), Rapid (10|0) with low-time auditory warnings.
- Sleek themes: Emerald Dark, Graphite Slate, Cyberpunk Neon, and Amber Warmth.
- Pure Web Audio API synthesized audio effects.

---

## 🤝 Co-op Anything Integration

Following the networking and testing principles from [cranebeaker/coop-anything](https://github.com/cranebeaker/coop-anything):

1. **Authoritative Relay with Checksum Sync**: Every move packet includes turn indices and a SHA-256 state hash to verify zero client desync.
2. **Flight Recorder (`coop_tools/flight_recorder.py`)**: Logs client/server frame events in COFR-compatible format and verifies zero desync across all plies.
3. **Fuzzing Suite (`coop_tools/fuzz_sync.py`)**: Tests thousands of simulated plies against invariant oracles (no double apply, valid macro transitions, deterministic hashes).
4. **Automated QA Suite (`coop_tools/run_qa_suite.py`)**: Headless bot battles certifying complete games with zero illegal moves or desyncs.

---

## 🚀 Quick Start

### 1. Launch the Server
```bash
cd master-tic-tac-toe
npm install
node server/server.js
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 2. Run Sync Fuzzer & QA Verification
```bash
python coop_tools/fuzz_sync.py
python coop_tools/run_qa_suite.py
```
