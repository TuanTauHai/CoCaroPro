/**
 * Class TabSyncManager: Đồng bộ hóa trạng thái trò chơi giữa 2 Tab bằng BroadcastChannel
 */
class TabSyncManager {
    constructor(gameInstance) {
        this.game = gameInstance;
        this.tabId = Math.random().toString(36).substring(2, 10);
        this.createdAt = Date.now();
        this.myRole = null;
        this.peerConnected = false;
        this.lastPeerSeen = 0;
        this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('caro_game_channel') : null;

        this.init();
    }

    init() {
        if (!this.channel) return;

        this.channel.onmessage = (event) => {
            const msg = event.data;
            if (!msg || msg.senderId === this.tabId || this.game.gameMode !== 'sync') return;

            switch (msg.type) {
                case 'PING':
                    this.lastPeerSeen = Date.now();
                    const newRole = this.createdAt <= msg.createdAt ? 'X' : 'O';
                    const changed = this.myRole !== newRole || !this.peerConnected;
                    this.myRole = newRole;
                    this.peerConnected = true;

                    if (changed) {
                        this.game.updateSyncUI();
                        if (this.myRole === 'X') this.broadcastState();
                    }
                    this.send({ type: 'PONG', createdAt: this.createdAt });
                    break;

                case 'PONG':
                    this.lastPeerSeen = Date.now();
                    this.myRole = this.createdAt <= msg.createdAt ? 'X' : 'O';
                    this.peerConnected = true;
                    this.game.updateSyncUI();
                    if (this.myRole === 'X') this.broadcastState();
                    break;

                case 'SYNC_STATE':
                    this.game.applySyncedState(msg);
                    break;

                case 'MOVE':
                    if (!this.game.gameOver && this.game.board[msg.r][msg.c] === null) {
                        this.game.executeMove(msg.r, msg.c, false);
                    }
                    break;

                case 'NEW_GAME':
                    document.getElementById('select-size').value = msg.size;
                    document.getElementById('select-rule').value = msg.rule;
                    this.game.startNewGame(false);
                    this.game.showToast('Đối thủ đã bắt đầu ván mới', 'fa-rotate');
                    break;

                case 'UNDO':
                    this.game.performUndoLocal();
                    this.game.showToast('Đối thủ đã xin đi lại 1 nước', 'fa-rotate-left');
                    break;
            }
        };

        setInterval(() => {
            if (this.game.gameMode === 'sync') {
                this.send({ type: 'PING', createdAt: this.createdAt });
                if (this.peerConnected && Date.now() - this.lastPeerSeen > 3000) {
                    this.peerConnected = false;
                    this.myRole = null;
                    this.game.updateSyncUI();
                }
            }
        }, 1000);
    }

    send(payload) {
        if (this.channel) {
            this.channel.postMessage({ ...payload, senderId: this.tabId });
        }
    }

    broadcastState() {
        if (this.game.gameMode !== 'sync') return;
        this.send({
            type: 'SYNC_STATE',
            size: this.game.size,
            rule: this.game.rule,
            board: this.game.board,
            currentPlayer: this.game.currentPlayer,
            history: this.game.history,
            gameOver: this.game.gameOver,
            winningCells: this.game.winningCells,
            scores: this.game.scores
        });
    }
}