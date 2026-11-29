class TabSyncManager {
    constructor(gameInstance) {
        this.game = gameInstance;
        this.tabId = Math.random().toString(36).substring(2, 10);
        this.createdAt = Date.now();
        this.peerId = null;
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
            if (!msg || !msg.senderId || msg.senderId === this.tabId || this.game.gameMode !== 'sync') return;

            if (this.peerId && msg.senderId !== this.peerId && msg.type !== 'PING') {
                return;
            }

            switch (msg.type) {
                case 'PING':
                    if (!this.peerId || this.peerId === msg.senderId) {
                        this.peerId = msg.senderId;
                        this.lastPeerSeen = Date.now();
                        const newRole = this.resolveRole(msg.createdAt, msg.senderId);
                        const changed = this.myRole !== newRole || !this.peerConnected;
                        this.myRole = newRole;
                        this.peerConnected = true;

                        if (changed) {
                            this.game.updateSyncUI();
                            if (this.myRole === 'X') this.broadcastState();
                        }
                        this.send({ type: 'PONG', createdAt: this.createdAt, targetId: msg.senderId });
                    }
                    break;

                case 'PONG':
                    if (msg.targetId && msg.targetId !== this.tabId) return;
                    if (!this.peerId || this.peerId === msg.senderId) {
                        this.peerId = msg.senderId;
                        this.lastPeerSeen = Date.now();
                        this.myRole = this.resolveRole(msg.createdAt, msg.senderId);
                        this.peerConnected = true;
                        this.game.updateSyncUI();
                        if (this.myRole === 'X') this.broadcastState();
                    }
                    break;

                case 'SYNC_STATE':
                    this.lastPeerSeen = Date.now();
                    this.game.applySyncedState(msg);
                    break;

                case 'MOVE':
                    this.lastPeerSeen = Date.now();
                    if (!this.game.gameOver && this.game.board[msg.r]?.[msg.c] === null) {
                        this.game.executeMove(msg.r, msg.c, false);
                    }
                    break;

                case 'NEW_GAME':
                    this.lastPeerSeen = Date.now();
                    const sizeSelect = document.getElementById('select-size');
                    if (sizeSelect && msg.size) sizeSelect.value = msg.size;
                    this.game.startNewGame(false);
                    this.game.showToast('Opponent started a new game', 'fa-rotate');
                    break;

                case 'UNDO':
                    this.lastPeerSeen = Date.now();
                    this.game.performUndoLocal();
                    this.game.showToast('Opponent undid their last move', 'fa-rotate-left');
                    break;
            }
        };

        setInterval(() => {
            if (this.game.gameMode === 'sync') {
                this.send({ type: 'PING', createdAt: this.createdAt });
                if (this.peerConnected && Date.now() - this.lastPeerSeen > 3000) {
                    this.resetPeerConnection();
                    this.game.updateSyncUI();
                }
            }
        }, 1000);
    }

    resolveRole(peerCreatedAt, peerId) {
        if (this.createdAt !== peerCreatedAt) {
            return this.createdAt < peerCreatedAt ? 'X' : 'O';
        }
        return this.tabId < peerId ? 'X' : 'O';
    }

    resetPeerConnection() {
        this.peerId = null;
        this.myRole = null;
        this.peerConnected = false;
        this.lastPeerSeen = 0;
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
            board: this.game.board,
            currentPlayer: this.game.currentPlayer,
            history: this.game.history,
            gameOver: this.game.gameOver,
            winningCells: this.game.winningCells,
            scores: this.game.scores
        });
    }
}