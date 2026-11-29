class SoundManager {
    constructor() {
        this.enabled = true;
        this.ctx = null;
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return null;
            this.ctx = new AudioContext();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
        return this.ctx;
    }

    playTone(freq, type, startTime, duration, peakGain) {
        const ctx = this.init();
        if (!ctx) return;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(peakGain, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.start(startTime);
        osc.stop(startTime + duration);
        osc.onended = () => {
            osc.disconnect();
            gain.disconnect();
        };
    }

    playMove(isPlayerX) {
        if (!this.enabled) return;
        try {
            const ctx = this.init();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.type = 'sine';
            osc.frequency.setValueAtTime(isPlayerX ? 520 : 420, now);
            osc.frequency.exponentialRampToValueAtTime(150, now + 0.08);

            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            osc.start(now);
            osc.stop(now + 0.08);
            osc.onended = () => {
                osc.disconnect();
                gain.disconnect();
            };
        } catch (_) { }
    }

    playWin() {
        if (!this.enabled) return;
        try {
            const ctx = this.init();
            if (!ctx) return;
            const notes = [523.25, 659.25, 783.99, 1046.50];
            notes.forEach((freq, i) => {
                this.playTone(freq, 'triangle', ctx.currentTime + i * 0.1, 0.3, 0.2);
            });
        } catch (_) { }
    }

    playLose() {
        if (!this.enabled) return;
        try {
            const ctx = this.init();
            if (!ctx) return;
            const notes = [440, 392, 349.23, 329.63];
            notes.forEach((freq, i) => {
                this.playTone(freq, 'sawtooth', ctx.currentTime + i * 0.15, 0.3, 0.12);
            });
        } catch (_) { }
    }
}