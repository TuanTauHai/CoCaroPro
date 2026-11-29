# 🎮 Gomoku Pro — Five in a Row Web Application

**Gomoku Pro** is a zero-backend, browser-based **Five in a Row (Gomoku)** strategy game built with **HTML5**, **CSS3 (Tailwind CSS)**, and **Vanilla JavaScript (ES6+)**. Engineered around a modular Object-Oriented Programming (OOP) architecture, the application supports single-player matches against a heuristic AI engine, local two-player battles on a single screen, and real-time peer-to-peer synchronization across two browser tabs without requiring an external server.

---

## 💻 Tech Stack, Languages & Browser APIs

* **Core Programming & Markup Languages:**
  * **HTML5:** Semantic document structure housing the responsive CSS Grid board, player scorecards, game mode controls, countdown timer, result modal, and toast notification system.
  * **CSS3 & Tailwind CSS (v3 CDN):** Utility-first responsive layout, class-based Dark/Light theme switching (`darkMode: 'class'`), and custom keyframe animations (`style.css`) for stone drop-in transitions, hint cell pulsing, and winning line highlights.
  * **JavaScript (ES6+):** Pure object-oriented codebase utilizing ES6 classes, arrow functions, `Set` lookups, array matrix manipulation, and event-driven state management with zero external JavaScript framework dependencies.
* **UI & Icon Assets:**
  * **Font Awesome 6 (CDN):** Scalable vector icons for audio controls, theme switching, timers, undo/hint actions, and toast alerts.
* **Native Web & Browser APIs:**
  * **BroadcastChannel API (`TabSyncManager.js`):** Enables real-time, low-latency cross-tab messaging over a named channel (`caro_game_channel`) within the same browser origin—powering serverless two-tab matchmaking and move synchronization.
  * **Web Audio API (`SoundManager.js`):** Procedurally synthesizes audio feedback (`OscillatorNode` + `GainNode` frequency sweeps) for stone placements, victory fanfare, and defeat cues without loading external `.mp3` or `.wav` files.
  * **DOM & MatchMedia APIs (`CaroGame.js`):** Powers incremental cell-level DOM updates for smooth rendering on large boards (`20x20`) and automatic detection of the user's operating system Dark/Light mode preference.

---

## 🏗️ Project Structure & OOP Architecture

The codebase is decoupled into four single-responsibility JavaScript classes alongside clean presentation files:

```text
CoCaroPro/
├── index.html              # Main UI layout, Tailwind dark-mode config, and script imports
├── style.css               # Custom keyframe animations (piece pop-in, hint pulse, win glow)
├── README.md               # Comprehensive technical documentation and setup guide
└── js/
    ├── SoundManager.js     # Procedural Web Audio API sound effect synthesizer
    ├── CaroAI.js           # Heuristic position evaluator and optimal move selector
    ├── TabSyncManager.js   # Cross-tab matchmaking, heartbeat monitor, and state sync
    └── CaroGame.js         # Core game controller (board state, win logic, timer, UI)
```

### Module Responsibilities

| File / Class | Responsibility | Key Methods |
| :--- | :--- | :--- |
| **`CaroGame.js`** (`CaroGame`) | Orchestrates game state, board matrices, turn order, move history, win detection, countdown timers, scoreboard, and DOM updates. | `startNewGame()`, `buildBoardGrid()`, `renderBoard()`, `executeMove()`, `checkWin()`, `undoMove()`, `showHint()` |
| **`CaroAI.js`** (`CaroAI`) | Evaluates candidate intersections around active pieces and selects optimal offensive/defensive moves based on difficulty. | `getBestMove()`, `getCandidateMoves()`, `evaluatePoint()`, `isValid()` |
| **`TabSyncManager.js`** (`TabSyncManager`) | Manages peer discovery, deterministic `X`/`O` role assignment, 1-on-1 peer locking, heartbeat checks, and state replication across two tabs. | `init()`, `resolveRole()`, `resetPeerConnection()`, `send()`, `broadcastState()` |
| **`SoundManager.js`** (`SoundManager`) | Generates non-blocking synthesized audio tones and automatically disconnects audio nodes upon completion. | `init()`, `playTone()`, `playMove()`, `playWin()`, `playLose()` |

---

## 🧠 Core Algorithms & Technical Mechanics

### 1. Standard Gomoku Win Detection (`CaroGame.checkWin`)
* Scans four directional vectors from the most recently placed stone `(r, c)`: horizontal `[0, 1]`, vertical `[1, 0]`, main diagonal `[1, 1]`, and anti-diagonal `[1, -1]`.
* Expands outward in both positive (`+dr, +dc`) and negative (`-dr, -dc`) directions along each axis, collecting consecutive coordinates belonging to `player`.
* Declares victory immediately when `line.length >= 5` and passes the exact coordinate array (`winningCells`) to highlight the winning sequence on the board.

### 2. Heuristic AI Scoring Engine (`CaroAI`)
* **Opening Response:** On move 2 (`history.length === 1`), selects a randomized valid adjacent intersection around the human player's opening stone to avoid repetitive opening patterns.
* **Search Space Pruning (`getCandidateMoves`):** Restricts evaluation to empty cells within a 2-cell Chebyshev radius (`dr, dc ∈ [-2, 2]`) of existing stones, using a `Set` (`"${nr},${nc}"`) to deduplicate candidates and keep move calculation instantaneous even on `20x20` boards.
* **Pattern Evaluation (`evaluatePoint`):** Evaluates both the AI's offensive potential (`attackScore`) and the opponent's threat level (`defenseScore`) by counting contiguous stones (`count`) and unblocked ends (`openEnds`):

| Pattern | Open Ends (`openEnds`) | Heuristic Score |
| :--- | :---: | :---: |
| **5 or more in a row** (`count >= 5`) | Any | `100,000` |
| **Open Four** (`count === 4`) | `2` | `15,000` |
| **Closed Four** (`count === 4`) | `1` | `2,500` |
| **Open Three** (`count === 3`) | `2` | `2,000` |
| **Closed Three** (`count === 3`) | `1` | `300` |
| **Open Two** (`count === 2`) | `2` | `150` |
| **Closed Two** (`count === 2`) | `1` | `30` |

* **Difficulty Weighting:**
  * **Easy:** `attackScore * 0.7 + defenseScore * 0.7` with a `45%` probability of choosing a random candidate move.
  * **Medium:** `attackScore * 1.0 + defenseScore * 0.9` for balanced offense and defense.
  * **Hard:** `attackScore * 1.15 + defenseScore * 1.0` for aggressive threat creation; also powers the **Hint** button.

### 3. Serverless 2-Tab Sync Protocol (`TabSyncManager`)
* **Peer Discovery & Heartbeat:** Tabs in `sync` mode broadcast `PING` messages every `1,000ms` and respond with `PONG`. If no message is received from the paired peer within `3,000ms`, the connection resets to waiting status.
* **Deterministic Role Assignment:** Compares tab initialization timestamps (`createdAt`) with `tabId` lexical tie-breaking—ensuring the earlier tab always becomes **Player X (Host)** and the second tab becomes **Player O (Guest)** without race conditions.
* **1-on-1 Session Isolation:** Locks onto the first paired `peerId` and ignores messages from any additional tabs opened on the same origin.
* **Message Types:**
  * `PING` / `PONG`: Presence detection and role negotiation.
  * `SYNC_STATE`: Full board, turn, history, score, and game-over state broadcast from Host (`X`) to Guest (`O`).
  * `MOVE`: Real-time coordinate transmission `(r, c)`.
  * `NEW_GAME`: Synchronizes board size and resets the match across both tabs.
  * `UNDO`: Reverts the latest move across both tabs (restricted to the player who made the last move).

### 4. Incremental DOM Rendering Optimization
* `buildBoardGrid()` creates the `size × size` DOM elements once and caches references in a 2D array (`this.cellElements[r][c]`).
* On each subsequent move, `renderBoard(animatedMove)` updates only cell background classes, last-move highlights, winning highlights, and applies the `.piece-anim` CSS animation exclusively to the newly placed stone—preventing layout thrashing and re-animating older stones.

---

## ✨ Key Features

* **3 Playable Modes:**
  * **vs Computer (PvE):** Challenge the heuristic AI across **Easy**, **Medium**, and **Hard** difficulty levels.
  * **2 Players Local (PvP):** Alternating turns on a single device.
  * **Quick Match (2 Tabs):** Open two tabs in the same browser to auto-pair and play live without a backend server.
* **Configurable Board Sizes:** Switch between `10x10`, `15x15`, and `20x20` grids.
* **Tactical & Quality-of-Life Controls:**
  * **Smart Undo:** Reverts 2 plies (full round) in PvE mode or 1 ply in PvP / Quick Match mode.
  * **Best-Move Hint:** Highlights the highest-scoring move in green using the Hard AI evaluator.
  * **Turn Countdown Timer:** Toggleable 30-second timer per turn with automatic timeout victory detection.
  * **Live Scoreboard:** Tracks wins for `X`, wins for `O`, and `Draws` with one-click score reset.
  * **Dark / Light Theme & Audio Toggle:** Instant theme switching and Web Audio mute control.

---

## ⚠️ Known Limitations & Architectural Trade-offs

* **Single-Ply Heuristic AI:** `CaroAI` evaluates immediate board patterns (1-ply lookahead) rather than performing deep multi-turn game-tree search (Minimax with Alpha-Beta pruning), so it does not calculate forced multi-step VCF/VCT sequences.
* **Same-Origin Browser Scope for Quick Match:** Because `BroadcastChannel` operates strictly within the same browser profile and origin, **Quick Match (2 Tabs)** works across tabs on one machine rather than over the internet between separate devices.
* **Independent Tab Timers:** In `sync` mode, each tab runs its own `setInterval` countdown timer locally; background tab throttling by browsers may cause minor timer drift between tabs.
* **Session-Only Persistence:** Scores and user settings (theme, sound, board size) reset on a full page reload rather than persisting in `localStorage`.

---

## 🚀 Getting Started

### Method 1: Local HTTP Server (Recommended for Quick Match)
Serving over `http://localhost` guarantees consistent `BroadcastChannel` behavior across all modern browsers:
1. Open a terminal or PowerShell inside the `CoCaroPro` folder:
   ```bash
   python -m http.server 8000
   ```
   *(Alternatively, using Node.js: `npx serve .`)*
2. Open `http://localhost:8000` in your browser.

### Method 2: Direct File Launch
1. Open the `CoCaroPro` directory in File Explorer.
2. Double-click **`index.html`** to launch the application directly in Chrome, Edge, Brave, or Firefox.

### Playing Quick Match (2 Tabs)
1. Open the application in **Tab 1** and select **Quick Match (2 Tabs)** under **Game Mode**.
2. Open the same URL in **Tab 2** within the same browser and select **Quick Match (2 Tabs)**.
3. Both tabs will pair automatically within 1 second (**Tab 1** plays **X**, **Tab 2** plays **O**).

---

## 🔮 Future Roadmap

* Implement **Minimax with Alpha-Beta Pruning** and threat-space search (VCF) for a stronger Hard AI mode.
* Add **`localStorage` persistence** for session scoreboards, theme preferences, and audio settings.
* Synchronize turn timestamps across tabs in `TabSyncManager` to eliminate background timer drift.
* Add optional **WebSocket / WebRTC** signaling support for cross-device online multiplayer.