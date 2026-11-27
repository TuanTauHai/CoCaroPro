/**
 * Class CaroAI: Thuật toán chấm điểm thế cờ và tìm nước đi tối ưu
 */
class CaroAI {
    constructor(directions) {
        this.directions = directions;
    }

    getBestMove(board, size, history, currentPlayer, difficulty, rule) {
        if (history.length === 1) {
            const first = history[0];
            const offsets = [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 1], [1, 0]];
            for (const [dr, dc] of offsets) {
                const nr = first.r + dr, nc = first.c + dc;
                if (this.isValid(nr, nc, size) && board[nr][nc] === null) {
                    return { r: nr, c: nc };
                }
            }
        }

        const candidates = this.getCandidateMoves(board, size);
        if (candidates.length === 0) {
            const mid = Math.floor(size / 2);
            return { r: mid, c: mid };
        }

        if (difficulty === 'easy' && Math.random() < 0.45) {
            return candidates[Math.floor(Math.random() * candidates.length)];
        }

        let bestScore = -Infinity;
        let bestMoves = [];
        const opponent = currentPlayer === 'X' ? 'O' : 'X';

        for (const move of candidates) {
            const attackScore = this.evaluatePoint(board, size, move.r, move.c, currentPlayer, rule);
            const defenseScore = this.evaluatePoint(board, size, move.r, move.c, opponent, rule);

            let totalScore = 0;
            if (difficulty === 'hard') totalScore = attackScore * 1.15 + defenseScore;
            else if (difficulty === 'medium') totalScore = attackScore + defenseScore * 0.9;
            else totalScore = attackScore * 0.7 + defenseScore * 0.7;

            if (totalScore > bestScore) {
                bestScore = totalScore;
                bestMoves = [move];
            } else if (totalScore === bestScore) {
                bestMoves.push(move);
            }
        }

        return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }

    getCandidateMoves(board, size) {
        const set = new Set();
        const moves = [];
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (board[r][c] !== null) {
                    for (let dr = -2; dr <= 2; dr++) {
                        for (let dc = -2; dc <= 2; dc++) {
                            const nr = r + dr, nc = c + dc;
                            if (this.isValid(nr, nc, size) && board[nr][nc] === null) {
                                const key = `${nr},${nc}`;
                                if (!set.has(key)) {
                                    set.add(key);
                                    moves.push({ r: nr, c: nc });
                                }
                            }
                        }
                    }
                }
            }
        }
        return moves;
    }

    evaluatePoint(board, size, r, c, player, rule) {
        let score = 0;
        for (const [dr, dc] of this.directions) {
            let count = 1;
            let openEnds = 0;

            let nr = r + dr, nc = c + dc;
            while (this.isValid(nr, nc, size) && board[nr][nc] === player) {
                count++;
                nr += dr;
                nc += dc;
            }
            if (this.isValid(nr, nc, size) && board[nr][nc] === null) openEnds++;

            let pr = r - dr, pc = c - dc;
            while (this.isValid(pr, pc, size) && board[pr][pc] === player) {
                count++;
                pr -= dr;
                pc -= dc;
            }
            if (this.isValid(pr, pc, size) && board[pr][pc] === null) openEnds++;

            if (count >= 5) {
                score += (rule === 'caro' && openEnds === 0) ? 500 : 100000;
            } else if (count === 4) {
                score += openEnds === 2 ? 15000 : (openEnds === 1 ? 2500 : 0);
            } else if (count === 3) {
                score += openEnds === 2 ? 2000 : (openEnds === 1 ? 300 : 0);
            } else if (count === 2) {
                score += openEnds === 2 ? 150 : (openEnds === 1 ? 30 : 0);
            }
        }
        return score;
    }

    isValid(r, c, size) {
        return r >= 0 && r < size && c >= 0 && c < size;
    }
}