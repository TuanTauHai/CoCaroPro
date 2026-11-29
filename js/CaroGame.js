class CaroGame {
    constructor() {
        this.directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
        this.sfx = new SoundManager();
        this.ai = new CaroAI(this.directions);
        this.sync = new TabSyncManager(this);

        this.size = 15;
        this.renderedSize = null;
        this.cellElements = [];
        this.board = [];
        this.currentPlayer = 'X';
        this.gameMode = 'pve';
        this.difficulty = 'medium';
        this.gameOver = false;
        this.history = [];
        this.winningCells = [];
        this.hintCell = null;
        this.scores = { X: 0, O: 0, draw: 0 };
        this.timerEnabled = true;
        this.timeLeft = 30;
        this.timerInterval = null;
        this.aiThinking = false;
        this.toastTimeout = null;

        this.init();
    }

    init() {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.documentElement.classList.add('dark');
            const iconTheme = document.getElementById('icon-theme');
            if (iconTheme) iconTheme.className = 'fa-solid fa-sun text-amber-400';
        }
        this.updateDifficultyUI();
        this.startNewGame(false);
    }

    startNewGame(broadcast = true) {
        const sizeEl = document.getElementById('select-size');
        const modeEl = document.getElementById('select-mode');
        if (sizeEl) this.size = parseInt(sizeEl.value, 10);
        if (modeEl) this.gameMode = modeEl.value;

        this.board = Array.from({ length: this.size }, () => Array(this.size).fill(null));
        this.currentPlayer = 'X';
        this.gameOver = false;
        this.history = [];
        this.winningCells = [];
        this.hintCell = null;
        this.aiThinking = false;

        const labelX = document.getElementById('label-player-x');
        const labelO = document.getElementById('label-player-o');

        if (this.gameMode === 'pve') {
            if (labelX) labelX.textContent = 'You';
            if (labelO) labelO.textContent = 'AI Bot';
        } else if (this.gameMode === 'pvp') {
            if (labelX) labelX.textContent = 'Player 1';
            if (labelO) labelO.textContent = 'Player 2';
        } else {
            this.updateSyncUI();
        }

        this.renderBoard(null);
        this.updateTurnUI();
        this.resetTimer();

        if (broadcast && this.gameMode === 'sync' && this.sync.peerConnected) {
            this.sync.send({ type: 'NEW_GAME', size: this.size });
        }
    }

    applySyncedState(msg) {
        this.size = msg.size;
        this.board = msg.board;
        this.currentPlayer = msg.currentPlayer;
        this.history = msg.history;
        this.gameOver = msg.gameOver;
        this.winningCells = msg.winningCells;
        this.scores = msg.scores;
        this.hintCell = null;

        const sizeEl = document.getElementById('select-size');
        if (sizeEl) sizeEl.value = this.size;
        this.updateScoreUI();
        this.renderBoard(null);
        this.updateTurnUI();
        this.resetTimer();
    }

    handleSettingsChange() {
        const modeEl = document.getElementById('select-mode');
        const mode = modeEl ? modeEl.value : this.gameMode;
        const diffContainer = document.getElementById('difficulty-container');
        if (diffContainer) diffContainer.style.display = mode === 'pve' ? 'block' : 'none';
        this.gameMode = mode;

        if (mode === 'sync') {
            this.sync.resetPeerConnection();
            this.updateSyncUI();
            this.sync.send({ type: 'PING', createdAt: this.sync.createdAt });
        } else {
            this.sync.resetPeerConnection();
            const syncBox = document.getElementById('sync-status-box');
            if (syncBox) syncBox.classList.add('hidden');
        }
        this.startNewGame(true);
    }

    setDifficulty(level) {
        this.difficulty = level;
        this.updateDifficultyUI();
        if (this.gameMode === 'pve') this.startNewGame(false);
    }

    updateDifficultyUI() {
        document.querySelectorAll('.diff-btn').forEach(btn => {
            const isSelected = btn.dataset.diff === this.difficulty;
            btn.className = isSelected
                ? 'diff-btn py-1.5 px-2 rounded-lg text-xs font-semibold border border-blue-600 bg-blue-600 text-white shadow-sm transition'
                : 'diff-btn py-1.5 px-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-600 transition';
        });
    }

    updateSyncUI() {
        const box = document.getElementById('sync-status-box');
        if (!box) return;
        if (this.gameMode !== 'sync') {
            box.classList.add('hidden');
            return;
        }
        box.classList.remove('hidden');

        const dot = document.getElementById('sync-dot');
        const text = document.getElementById('sync-status-text');
        const badge = document.getElementById('sync-role-badge');
        const labelX = document.getElementById('label-player-x');
        const labelO = document.getElementById('label-player-o');

        if (this.sync.peerConnected) {
            if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500';
            if (text) text.textContent = 'Connected to Tab 2!';
            if (badge) badge.textContent = this.sync.myRole === 'X' ? 'You: X (Host)' : 'You: O (Guest)';
            if (labelX) labelX.textContent = this.sync.myRole === 'X' ? 'You (This Tab)' : 'Opponent (Tab 2)';
            if (labelO) labelO.textContent = this.sync.myRole === 'O' ? 'You (This Tab)' : 'Opponent (Tab 2)';
        } else {
            if (dot) dot.className = 'w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse';
            if (text) text.textContent = 'Searching for second tab...';
            if (badge) badge.textContent = 'Role: Waiting';
        }
    }

    buildBoardGrid() {
        const boardEl = document.getElementById('board');
        if (!boardEl) return;

        boardEl.style.gridTemplateColumns = `repeat(${this.size}, minmax(0, 1fr))`;
        boardEl.innerHTML = '';
        this.cellElements = Array.from({ length: this.size }, () => Array(this.size).fill(null));

        const fontSizeClass = this.size === 10
            ? 'text-xl sm:text-2xl'
            : (this.size === 15 ? 'text-base sm:text-xl' : 'text-xs sm:text-base');

        for (let r = 0; r < this.size; r++) {
            for (let c = 0; c < this.size; c++) {
                const cell = document.createElement('div');
                cell.className = `board-cell border-[0.5px] border-slate-300/80 dark:border-slate-700 flex items-center justify-center cursor-pointer transition-colors ${fontSizeClass}`;
                cell.onclick = () => this.onCellClick(r, c);
                boardEl.appendChild(cell);
                this.cellElements[r][c] = cell;
            }
        }
        this.renderedSize = this.size;
    }

    renderBoard(animatedMove = null) {
        if (this.renderedSize !== this.size || this.cellElements.length !== this.size) {
            this.buildBoardGrid();
        }

        const lastMove = this.history.length > 0 ? this.history[this.history.length - 1] : null;
        const winSet = new Set(this.winningCells.map(([wr, wc]) => `${wr},${wc}`));
        const fontSizeClass = this.size === 10
            ? 'text-xl sm:text-2xl'
            : (this.size === 15 ? 'text-base sm:text-xl' : 'text-xs sm:text-base');

        for (let r = 0; r < this.size; r++) {
            for (let c = 0; c < this.size; c++) {
                const cell = this.cellElements[r][c];
                if (!cell) continue;

                const val = this.board[r][c];
                const isLast = lastMove && lastMove.r === r && lastMove.c === c;
                const isWin = winSet.has(`${r},${c}`);
                const isHint = this.hintCell && this.hintCell.r === r && this.hintCell.c === c;
                const shouldAnimate = animatedMove && animatedMove.r === r && animatedMove.c === c;

                let bgClass = 'bg-amber-50/80 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-slate-700/80';
                if (isWin) bgClass = 'win-cell';
                else if (isHint) bgClass = 'hint-cell';
                else if (isLast) bgClass = 'bg-amber-200/80 dark:bg-amber-900/40';

                cell.className = `board-cell border-[0.5px] border-slate-300/80 dark:border-slate-700 flex items-center justify-center cursor-pointer transition-colors ${bgClass} ${fontSizeClass}`;

                if (val === 'X') {
                    const animClass = shouldAnimate ? 'piece-anim' : '';
                    cell.innerHTML = `<span class="${animClass} font-black text-blue-600 dark:text-blue-400 drop-shadow-sm">X</span>`;
                } else if (val === 'O') {
                    const animClass = shouldAnimate ? 'piece-anim' : '';
                    cell.innerHTML = `<span class="${animClass} font-black text-rose-500 dark:text-rose-400 drop-shadow-sm">O</span>`;
                } else if (cell.innerHTML !== '') {
                    cell.innerHTML = '';
                }
            }
        }

        const btnUndo = document.getElementById('btn-undo');
        const btnHint = document.getElementById('btn-hint');
        if (btnUndo) btnUndo.disabled = !(this.history.length > 0 && !this.gameOver && !this.aiThinking);
        if (btnHint) btnHint.disabled = this.gameOver || this.aiThinking;
    }

    onCellClick(r, c) {
        if (this.gameOver || this.aiThinking || this.board[r][c] !== null) return;
        if (this.gameMode === 'pve' && this.currentPlayer === 'O') return;

        if (this.gameMode === 'sync') {
            if (!this.sync.peerConnected) {
                this.showToast('Please open a second tab to pair!', 'fa-circle-exclamation');
                return;
            }
            if (this.sync.myRole && this.currentPlayer !== this.sync.myRole) {
                this.showToast(`Waiting for opponent's turn (${this.currentPlayer})!`, 'fa-hourglass-half');
                return;
            }
        }
        this.executeMove(r, c, true);
    }

    executeMove(r, c, isLocalAction) {
        const player = this.currentPlayer;
        this.board[r][c] = player;
        const moveObj = { r, c, player };
        this.history.push(moveObj);
        this.hintCell = null;

        this.sfx.playMove(player === 'X');

        if (isLocalAction && this.gameMode === 'sync') {
            this.sync.send({ type: 'MOVE', r, c });
        }

        const winCoords = this.checkWin(r, c, player);
        if (winCoords) {
            this.gameOver = true;
            this.winningCells = winCoords;
            this.scores[player]++;
            this.updateScoreUI();
            this.renderBoard(moveObj);
            this.stopTimer();
            this.handleGameEnd(player);
            return;
        }

        if (this.history.length === this.size * this.size) {
            this.gameOver = true;
            this.scores.draw++;
            this.updateScoreUI();
            this.renderBoard(moveObj);
            this.stopTimer();
            this.handleGameEnd('DRAW');
            return;
        }

        this.currentPlayer = player === 'X' ? 'O' : 'X';
        this.renderBoard(moveObj);
        this.updateTurnUI();
        this.resetTimer();

        if (this.gameMode === 'pve' && this.currentPlayer === 'O' && !this.gameOver) {
            this.aiThinking = true;
            const turnText = document.getElementById('turn-text');
            if (turnText) turnText.textContent = 'AI is thinking...';
            setTimeout(() => {
                const aiMove = this.ai.getBestMove(this.board, this.size, this.history, 'O', this.difficulty);
                this.aiThinking = false;
                if (aiMove && !this.gameOver) this.executeMove(aiMove.r, aiMove.c, false);
            }, 320);
        }
    }

    checkWin(r, c, player) {
        for (const [dr, dc] of this.directions) {
            const line = [[r, c]];
            let nr = r + dr;
            let nc = c + dc;
            while (this.ai.isValid(nr, nc, this.size) && this.board[nr][nc] === player) {
                line.push([nr, nc]);
                nr += dr;
                nc += dc;
            }

            let pr = r - dr;
            let pc = c - dc;
            while (this.ai.isValid(pr, pc, this.size) && this.board[pr][pc] === player) {
                line.unshift([pr, pc]);
                pr -= dr;
                pc -= dc;
            }

            if (line.length >= 5) {
                return line;
            }
        }
        return null;
    }

    undoMove() {
        if (this.history.length === 0 || this.gameOver || this.aiThinking) return;
        if (this.gameMode === 'sync' && this.sync.myRole) {
            const lastMove = this.history[this.history.length - 1];
            if (lastMove.player !== this.sync.myRole) {
                this.showToast('You can only undo right after your own move!', 'fa-circle-exclamation');
                return;
            }
        }
        this.performUndoLocal();
        if (this.gameMode === 'sync') this.sync.send({ type: 'UNDO' });
    }

    performUndoLocal() {
        const steps = (this.gameMode === 'pve' && this.history.length >= 2) ? 2 : 1;
        for (let i = 0; i < steps; i++) {
            const last = this.history.pop();
            if (last) {
                this.board[last.r][last.c] = null;
                this.currentPlayer = last.player;
            }
        }
        this.hintCell = null;
        this.renderBoard(null);
        this.updateTurnUI();
        this.resetTimer();
    }

    showHint() {
        if (this.gameOver || this.aiThinking) return;
        this.hintCell = this.history.length === 0
            ? { r: Math.floor(this.size / 2), c: Math.floor(this.size / 2) }
            : this.ai.getBestMove(this.board, this.size, this.history, this.currentPlayer, 'hard');
        this.renderBoard(null);
        this.showToast('Best move highlighted in green!', 'fa-lightbulb');
    }

    resetTimer() {
        this.stopTimer();
        const timerBox = document.getElementById('timer-box');
        const timerDisplay = document.getElementById('timer-display');
        if (!this.timerEnabled || this.gameOver) {
            if (timerBox) timerBox.classList.add('opacity-40');
            if (timerDisplay) timerDisplay.textContent = '--';
            return;
        }
        if (timerBox) timerBox.classList.remove('opacity-40');
        this.timeLeft = 30;
        this.updateTimerDisplay();

        this.timerInterval = setInterval(() => {
            this.timeLeft--;
            this.updateTimerDisplay();
            if (this.timeLeft <= 0) {
                this.stopTimer();
                const winner = this.currentPlayer === 'X' ? 'O' : 'X';
                this.gameOver = true;
                this.scores[winner]++;
                this.updateScoreUI();
                this.renderBoard(null);
                this.handleGameEnd(winner, 'Time ran out for the turn!');
            }
        }, 1000);
    }

    stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    updateTimerDisplay() {
        const display = document.getElementById('timer-display');
        if (!display) return;
        display.textContent = `${this.timeLeft}s`;
        display.classList.toggle('text-rose-500', this.timeLeft <= 5);
    }

    toggleTimerSetting() {
        const toggle = document.getElementById('toggle-timer');
        this.timerEnabled = toggle ? toggle.checked : !this.timerEnabled;
        this.resetTimer();
    }

    updateTurnUI() {
        const isX = this.currentPlayer === 'X';
        const cardX = document.getElementById('card-x');
        const cardO = document.getElementById('card-o');
        const turnPing = document.getElementById('turn-ping');
        const turnDot = document.getElementById('turn-dot');
        const turnText = document.getElementById('turn-text');

        if (cardX) {
            cardX.className = isX
                ? 'p-3 rounded-xl border-2 border-blue-500 bg-blue-50/70 dark:bg-blue-900/30 transition-all scale-[1.02]'
                : 'p-3 rounded-xl border-2 border-transparent bg-slate-50 dark:bg-slate-700/30 transition-all opacity-75';
        }
        if (cardO) {
            cardO.className = !isX
                ? 'p-3 rounded-xl border-2 border-rose-500 bg-rose-50/70 dark:bg-rose-900/30 transition-all scale-[1.02]'
                : 'p-3 rounded-xl border-2 border-transparent bg-slate-50 dark:bg-slate-700/30 transition-all opacity-75';
        }
        if (turnPing) {
            turnPing.className = `animate-ping absolute inline-flex h-full w-full rounded-full ${isX ? 'bg-blue-400' : 'bg-rose-400'} opacity-75`;
        }
        if (turnDot) {
            turnDot.className = `relative inline-flex rounded-full h-3 w-3 ${isX ? 'bg-blue-600' : 'bg-rose-500'}`;
        }
        if (turnText) {
            turnText.textContent = isX ? "X's Turn" : (this.gameMode === 'pve' ? "AI's Turn (O)" : "O's Turn");
        }
    }

    updateScoreUI() {
        const scoreX = document.getElementById('score-x');
        const scoreO = document.getElementById('score-o');
        const scoreDraw = document.getElementById('score-draw');
        if (scoreX) scoreX.textContent = this.scores.X;
        if (scoreO) scoreO.textContent = this.scores.O;
        if (scoreDraw) scoreDraw.textContent = this.scores.draw;
    }

    resetScores() {
        this.scores = { X: 0, O: 0, draw: 0 };
        this.updateScoreUI();
        if (this.gameMode === 'sync' && this.sync.peerConnected) this.sync.broadcastState();
        this.showToast('Scores reset to 0', 'fa-rotate-left');
    }

    handleGameEnd(winner, customSubtitle = null) {
        const modal = document.getElementById('result-modal');
        const box = document.getElementById('result-modal-box');
        const iconBg = document.getElementById('modal-icon-bg');
        const title = document.getElementById('modal-title');
        const subtitle = document.getElementById('modal-subtitle');

        if (winner === 'DRAW') {
            this.sfx.playMove(true);
            if (iconBg) iconBg.textContent = '🤝';
            if (title) title.textContent = "It's a Draw!";
            if (subtitle) subtitle.textContent = 'The board is full with no five-in-a-row winner.';
        } else {
            const isLose = (this.gameMode === 'pve' && winner === 'O') ||
                (this.gameMode === 'sync' && this.sync.myRole && winner !== this.sync.myRole);
            if (isLose) {
                this.sfx.playLose();
                if (iconBg) iconBg.textContent = '💔';
                if (title) title.textContent = `${winner} Wins!`;
                if (subtitle) subtitle.textContent = customSubtitle || 'Your opponent connected five in a row first.';
            } else {
                this.sfx.playWin();
                if (iconBg) iconBg.textContent = '🏆';
                if (title) title.textContent = `${winner} Wins!`;
                if (subtitle) subtitle.textContent = customSubtitle || 'Congratulations on a well-played victory!';
            }
        }

        if (modal) {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }
        if (box) {
            setTimeout(() => box.classList.remove('scale-95'), 10);
        }
    }

    closeModal() {
        const modal = document.getElementById('result-modal');
        const box = document.getElementById('result-modal-box');
        if (box) box.classList.add('scale-95');
        setTimeout(() => {
            if (modal) {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
            }
        }, 150);
    }

    toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        const iconTheme = document.getElementById('icon-theme');
        if (iconTheme) iconTheme.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon';
    }

    toggleSound() {
        this.sfx.enabled = !this.sfx.enabled;
        const iconSound = document.getElementById('icon-sound');
        if (iconSound) {
            iconSound.className = this.sfx.enabled
                ? 'fa-solid fa-volume-high'
                : 'fa-solid fa-volume-xmark text-rose-500';
        }
        this.showToast(this.sfx.enabled ? 'Sound enabled' : 'Sound muted');
    }

    showToast(message, iconClass = 'fa-circle-info') {
        const toast = document.getElementById('toast');
        const toastMsg = document.getElementById('toast-msg');
        const toastIcon = document.getElementById('toast-icon');
        if (toastMsg) toastMsg.textContent = message;
        if (toastIcon) toastIcon.className = `fa-solid ${iconClass} text-blue-400 dark:text-blue-600`;
        if (!toast) return;

        toast.classList.remove('translate-y-20', 'opacity-0');
        if (this.toastTimeout) clearTimeout(this.toastTimeout);
        this.toastTimeout = setTimeout(() => toast.classList.add('translate-y-20', 'opacity-0'), 2600);
    }
}

let game;
window.onload = () => {
    game = new CaroGame();
};