/**
 * Class CaroGame: Điều khiển toàn bộ luồng trò chơi, bàn cờ, luật chơi và giao diện
 */
class CaroGame {
    constructor() {
        this.directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
        this.sfx = new SoundManager();
        this.ai = new CaroAI(this.directions);
        this.sync = new TabSyncManager(this);

        this.size = 15;
        this.board = [];
        this.currentPlayer = 'X';
        this.gameMode = 'pve';
        this.difficulty = 'medium';
        this.rule = 'gomoku';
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
            document.getElementById('icon-theme').className = 'fa-solid fa-sun text-amber-400';
        }
        this.updateDifficultyUI();
        this.startNewGame(false);
    }

    startNewGame(broadcast = true) {
        this.size = parseInt(document.getElementById('select-size').value, 10);
        this.rule = document.getElementById('select-rule').value;
        this.gameMode = document.getElementById('select-mode').value;

        this.board = Array.from({ length: this.size }, () => Array(this.size).fill(null));
        this.currentPlayer = 'X';
        this.gameOver = false;
        this.history = [];
        this.winningCells = [];
        this.hintCell = null;
        this.aiThinking = false;

        if (this.gameMode === 'pve') {
            document.getElementById('label-player-x').textContent = 'Bạn';
            document.getElementById('label-player-o').textContent = 'Máy (AI)';
        } else if (this.gameMode === 'pvp') {
            document.getElementById('label-player-x').textContent = 'Người chơi 1';
            document.getElementById('label-player-o').textContent = 'Người chơi 2';
        } else {
            this.updateSyncUI();
        }

        this.renderBoard();
        this.updateTurnUI();
        this.resetTimer();

        if (broadcast && this.gameMode === 'sync') {
            this.sync.send({ type: 'NEW_GAME', size: this.size, rule: this.rule });
        }
    }

    applySyncedState(msg) {
        this.size = msg.size;
        this.rule = msg.rule;
        this.board = msg.board;
        this.currentPlayer = msg.currentPlayer;
        this.history = msg.history;
        this.gameOver = msg.gameOver;
        this.winningCells = msg.winningCells;
        this.scores = msg.scores;
        this.hintCell = null;

        document.getElementById('select-size').value = this.size;
        document.getElementById('select-rule').value = this.rule;
        this.updateScoreUI();
        this.renderBoard();
        this.updateTurnUI();
        this.resetTimer();
    }

    handleSettingsChange() {
        const mode = document.getElementById('select-mode').value;
        document.getElementById('difficulty-container').style.display = mode === 'pve' ? 'block' : 'none';
        this.gameMode = mode;

        if (mode === 'sync') {
            this.sync.peerConnected = false;
            this.sync.myRole = null;
            this.updateSyncUI();
            this.sync.send({ type: 'PING', createdAt: this.sync.createdAt });
        } else {
            document.getElementById('sync-status-box').classList.add('hidden');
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
        if (this.gameMode !== 'sync') {
            box.classList.add('hidden');
            return;
        }
        box.classList.remove('hidden');

        const dot = document.getElementById('sync-dot');
        const text = document.getElementById('sync-status-text');
        const badge = document.getElementById('sync-role-badge');

        if (this.sync.peerConnected) {
            dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500';
            text.textContent = 'Đã kết nối với Tab 2!';
            badge.textContent = this.sync.myRole === 'X' ? 'Bạn cầm: X (Chủ)' : 'Bạn cầm: O (Khách)';
            document.getElementById('label-player-x').textContent = this.sync.myRole === 'X' ? 'Bạn (Tab này)' : 'Đối thủ (Tab 2)';
            document.getElementById('label-player-o').textContent = this.sync.myRole === 'O' ? 'Bạn (Tab này)' : 'Đối thủ (Tab 2)';
        } else {
            dot.className = 'w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse';
            text.textContent = 'Đang tìm tab thứ 2...';
            badge.textContent = 'Vai: Chờ ghép đôi';
        }
    }

    renderBoard() {
        const boardEl = document.getElementById('board');
        boardEl.style.gridTemplateColumns = `repeat(${this.size}, minmax(0, 1fr))`;
        boardEl.innerHTML = '';

        const lastMove = this.history.length > 0 ? this.history[this.history.length - 1] : null;
        const fontSizeClass = this.size === 10 ? 'text-xl sm:text-2xl' : (this.size === 15 ? 'text-base sm:text-xl' : 'text-xs sm:text-base');

        for (let r = 0; r < this.size; r++) {
            for (let c = 0; c < this.size; c++) {
                const cell = document.createElement('div');
                const val = this.board[r][c];
                const isLast = lastMove && lastMove.r === r && lastMove.c === c;
                const isWin = this.winningCells.some(([wr, wc]) => wr === r && wc === c);
                const isHint = this.hintCell && this.hintCell.r === r && this.hintCell.c === c;

                let bgClass = 'bg-amber-50/80 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-slate-700/80';
                if (isWin) bgClass = 'win-cell';
                else if (isHint) bgClass = 'hint-cell';
                else if (isLast) bgClass = 'bg-amber-200/80 dark:bg-amber-900/40';

                cell.className = `board-cell border-[0.5px] border-slate-300/80 dark:border-slate-700 flex items-center justify-center cursor-pointer transition-colors ${bgClass} ${fontSizeClass}`;
                cell.onclick = () => this.onCellClick(r, c);

                if (val === 'X') cell.innerHTML = `<span class="piece-anim font-black text-blue-600 dark:text-blue-400 drop-shadow-sm">X</span>`;
                else if (val === 'O') cell.innerHTML = `<span class="piece-anim font-black text-rose-500 dark:text-rose-400 drop-shadow-sm">O</span>`;

                boardEl.appendChild(cell);
            }
        }

        document.getElementById('btn-undo').disabled = !(this.history.length > 0 && !this.gameOver && !this.aiThinking);
        document.getElementById('btn-hint').disabled = this.gameOver || this.aiThinking;
    }

    onCellClick(r, c) {
        if (this.gameOver || this.aiThinking || this.board[r][c] !== null) return;
        if (this.gameMode === 'pve' && this.currentPlayer === 'O') return;

        if (this.gameMode === 'sync') {
            if (!this.sync.peerConnected) {
                this.showToast('Vui lòng mở thêm 1 tab nữa để ghép đôi!', 'fa-circle-exclamation');
                return;
            }
            if (this.sync.myRole && this.currentPlayer !== this.sync.myRole) {
                this.showToast(`Đang là lượt của đối thủ (${this.currentPlayer})!`, 'fa-hourglass-half');
                return;
            }
        }
        this.executeMove(r, c, true);
    }

    executeMove(r, c, isLocalAction) {
        const player = this.currentPlayer;
        this.board[r][c] = player;
        this.history.push({ r, c, player });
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
            this.renderBoard();
            this.stopTimer();
            this.handleGameEnd(player);
            return;
        }

        if (this.history.length === this.size * this.size) {
            this.gameOver = true;
            this.scores.draw++;
            this.updateScoreUI();
            this.renderBoard();
            this.stopTimer();
            this.handleGameEnd('DRAW');
            return;
        }

        this.currentPlayer = player === 'X' ? 'O' : 'X';
        this.renderBoard();
        this.updateTurnUI();
        this.resetTimer();

        if (this.gameMode === 'pve' && this.currentPlayer === 'O' && !this.gameOver) {
            this.aiThinking = true;
            document.getElementById('turn-text').textContent = 'Máy đang suy nghĩ...';
            setTimeout(() => {
                const aiMove = this.ai.getBestMove(this.board, this.size, this.history, 'O', this.difficulty, this.rule);
                this.aiThinking = false;
                if (aiMove && !this.gameOver) this.executeMove(aiMove.r, aiMove.c, false);
            }, 320);
        }
    }

    checkWin(r, c, player) {
        const opponent = player === 'X' ? 'O' : 'X';
        for (const [dr, dc] of this.directions) {
            const line = [[r, c]];
            let nr = r + dr, nc = c + dc;
            while (this.ai.isValid(nr, nc, this.size) && this.board[nr][nc] === player) {
                line.push([nr, nc]);
                nr += dr;
                nc += dc;
            }
            const blockEnd1 = this.ai.isValid(nr, nc, this.size) && this.board[nr][nc] === opponent;

            let pr = r - dr, pc = c - dc;
            while (this.ai.isValid(pr, pc, this.size) && this.board[pr][pc] === player) {
                line.unshift([pr, pc]);
                pr -= dr;
                pc -= dc;
            }
            const blockEnd2 = this.ai.isValid(pr, pc, this.size) && this.board[pr][pc] === opponent;

            if (line.length >= 5) {
                if (this.rule === 'gomoku' || line.length > 5 || !(blockEnd1 && blockEnd2)) {
                    return line;
                }
            }
        }
        return null;
    }

    undoMove() {
        if (this.history.length === 0 || this.gameOver || this.aiThinking) return;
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
        this.renderBoard();
        this.updateTurnUI();
        this.resetTimer();
    }

    showHint() {
        if (this.gameOver || this.aiThinking) return;
        this.hintCell = this.history.length === 0
            ? { r: Math.floor(this.size / 2), c: Math.floor(this.size / 2) }
            : this.ai.getBestMove(this.board, this.size, this.history, this.currentPlayer, 'hard', this.rule);
        this.renderBoard();
        this.showToast('Đã gợi ý nước đi tối ưu màu xanh!', 'fa-lightbulb');
    }

    resetTimer() {
        this.stopTimer();
        const timerBox = document.getElementById('timer-box');
        if (!this.timerEnabled || this.gameOver) {
            timerBox.classList.add('opacity-40');
            document.getElementById('timer-display').textContent = '--';
            return;
        }
        timerBox.classList.remove('opacity-40');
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
                this.renderBoard();
                this.handleGameEnd(winner, 'Hết thời gian suy nghĩ cho lượt đi!');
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
        display.textContent = `${this.timeLeft}s`;
        display.classList.toggle('text-rose-500', this.timeLeft <= 5);
    }

    toggleTimerSetting() {
        this.timerEnabled = document.getElementById('toggle-timer').checked;
        this.resetTimer();
    }

    updateTurnUI() {
        const isX = this.currentPlayer === 'X';
        document.getElementById('card-x').className = isX
            ? 'p-3 rounded-xl border-2 border-blue-500 bg-blue-50/70 dark:bg-blue-900/30 transition-all scale-[1.02]'
            : 'p-3 rounded-xl border-2 border-transparent bg-slate-50 dark:bg-slate-700/30 transition-all opacity-75';
        document.getElementById('card-o').className = !isX
            ? 'p-3 rounded-xl border-2 border-rose-500 bg-rose-50/70 dark:bg-rose-900/30 transition-all scale-[1.02]'
            : 'p-3 rounded-xl border-2 border-transparent bg-slate-50 dark:bg-slate-700/30 transition-all opacity-75';

        document.getElementById('turn-ping').className = `animate-ping absolute inline-flex h-full w-full rounded-full ${isX ? 'bg-blue-400' : 'bg-rose-400'} opacity-75`;
        document.getElementById('turn-dot').className = `relative inline-flex rounded-full h-3 w-3 ${isX ? 'bg-blue-600' : 'bg-rose-500'}`;
        document.getElementById('turn-text').textContent = isX ? 'Lượt của X' : (this.gameMode === 'pve' ? 'Lượt của Máy (O)' : 'Lượt của O');
    }

    updateScoreUI() {
        document.getElementById('score-x').textContent = this.scores.X;
        document.getElementById('score-o').textContent = this.scores.O;
        document.getElementById('score-draw').textContent = this.scores.draw;
    }

    resetScores() {
        this.scores = { X: 0, O: 0, draw: 0 };
        this.updateScoreUI();
        if (this.gameMode === 'sync') this.sync.broadcastState();
        this.showToast('Đã đặt lại bảng tỉ số về 0', 'fa-rotate-left');
    }

    handleGameEnd(winner, customSubtitle = null) {
        const modal = document.getElementById('result-modal');
        const box = document.getElementById('result-modal-box');
        const iconBg = document.getElementById('modal-icon-bg');
        const title = document.getElementById('modal-title');
        const subtitle = document.getElementById('modal-subtitle');

        if (winner === 'DRAW') {
            iconBg.textContent = '🤝';
            title.textContent = 'Ván Cờ Hòa!';
            subtitle.textContent = 'Bàn cờ đã kín chỗ, hai bên bất phân thắng bại.';
        } else {
            const isLose = (this.gameMode === 'pve' && winner === 'O') ||
                           (this.gameMode === 'sync' && this.sync.myRole && winner !== this.sync.myRole);
            if (isLose) {
                this.sfx.playLose();
                iconBg.textContent = '💔';
                title.textContent = `${winner} Chiến Thắng!`;
                subtitle.textContent = customSubtitle || 'Rất tiếc, bạn đã để đối thủ tạo chuỗi 5 quân trước.';
            } else {
                this.sfx.playWin();
                iconBg.textContent = '🏆';
                title.textContent = `${winner} Chiến Thắng!`;
                subtitle.textContent = customSubtitle || 'Chúc mừng chiến thắng đầy thuyết phục của bạn!';
            }
        }

        modal.classList.remove('hidden');
        modal.classList.add('flex');
        setTimeout(() => box.classList.remove('scale-95'), 10);
    }

    closeModal() {
        const modal = document.getElementById('result-modal');
        document.getElementById('result-modal-box').classList.add('scale-95');
        setTimeout(() => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }, 150);
    }

    toggleTheme() {
        const isDark = document.documentElement.classList.toggle('dark');
        document.getElementById('icon-theme').className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon';
    }

    toggleSound() {
        this.sfx.enabled = !this.sfx.enabled;
        document.getElementById('icon-sound').className = this.sfx.enabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark text-rose-500';
        this.showToast(this.sfx.enabled ? 'Đã bật âm thanh' : 'Đã tắt âm thanh');
    }

    showToast(message, iconClass = 'fa-circle-info') {
        const toast = document.getElementById('toast');
        document.getElementById('toast-msg').textContent = message;
        document.getElementById('toast-icon').className = `fa-solid ${iconClass} text-blue-400 dark:text-blue-600`;
        toast.classList.remove('translate-y-20', 'opacity-0');
        if (this.toastTimeout) clearTimeout(this.toastTimeout);
        this.toastTimeout = setTimeout(() => toast.classList.add('translate-y-20', 'opacity-0'), 2600);
    }
}

// Khởi tạo đối tượng game toàn cục khi trang tải xong
let game;
window.onload = () => {
    game = new CaroGame();
};