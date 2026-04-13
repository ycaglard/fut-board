class PrepareScene extends Phaser.Scene {
    constructor() {
        super({ key: 'PrepareScene' });

        // Must match GameScene board config exactly
        this.COLS      = 14;
        this.ROWS      = 16;
        this.GOAL_ROWS = 4;
        this.GOAL_COLS = 1;

        this.REQUIRED_ON_BOARD = 11;
        this.RESERVE_SLOTS     = 7; // 18 - 11
    }

    create() {
        const gameWidth  = this.cameras.main.width;
        const gameHeight = this.cameras.main.height;

        const padding          = 20;
        const sidePanelWidth   = 200;
        const btnAreaHeight    = 90;
        const titleHeight      = 34;
        const reserveAreaHeight = 78; // strip above the board for reserve squad

        const availableWidth  = gameWidth  - (padding * 2) - sidePanelWidth;
        const availableHeight = gameHeight - (padding * 2) - btnAreaHeight
                                           - titleHeight - reserveAreaHeight - 12;

        const totalColsIncludingGoals = this.COLS + (2 * this.GOAL_COLS);
        this.cellWidth  = availableWidth  / totalColsIncludingGoals;
        this.cellHeight = availableHeight / this.ROWS;

        const leftGoalWidth  = this.GOAL_COLS * this.cellWidth;
        const reserveAreaY   = padding + titleHeight + 4;
        this.boardX          = padding + leftGoalWidth;
        this.boardY          = reserveAreaY + reserveAreaHeight + 8;

        // ── Reserve squad strip (above board, left-player side) ───
        this.drawReserveArea(reserveAreaY, reserveAreaHeight);

        this.drawBoard();

        // ── Title ────────────────────────────────────────────────
        this.add.text(
            this.boardX + (this.COLS * this.cellWidth) / 2,
            padding + 2,
            'PREPARE YOUR TEAM',
            {
                fontSize: '22px',
                fontFamily: 'Arial Black, sans-serif',
                color: '#ffcc00',
                stroke: '#000000',
                strokeThickness: 4
            }
        ).setOrigin(0.5, 0);

        // ── On-board counter ─────────────────────────────────────
        this.counterText = this.add.text(
            this.boardX + (this.COLS * this.cellWidth) - 4,
            reserveAreaY + reserveAreaHeight - 4,
            '0 / 11 on board',
            { fontSize: '15px', fontFamily: 'Arial, sans-serif', color: '#ffffff' }
        ).setOrigin(1, 1).setDepth(1);

        // ── Pieces: first 7 start in reserve slots, remaining 11 in side panel ──
        const sidePanelX      = this.boardX + (this.COLS * this.cellWidth) + (this.GOAL_COLS * this.cellWidth) + 10;
        const sidePanelPadding = 10;
        const pieceRadius    = Math.min(this.cellWidth, this.cellHeight) * 0.4;
        const innerPanelWidth = sidePanelWidth - (sidePanelPadding * 2);
        const spacing        = (pieceRadius * 2) + 8;
        const colsPerRow     = Math.max(1, Math.floor(innerPanelWidth / spacing));
        const sideStartX     = sidePanelX + sidePanelPadding + pieceRadius;
        const sideStartY     = this.boardY + 40;

        // Label above side panel
        this.add.text(sidePanelX + (sidePanelWidth / 2) - sidePanelPadding, this.boardY + 10, 'Players', {
            fontSize: '16px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaaacc'
        }).setOrigin(0.5, 0);

        this.playerPieces = this.add.group();
        const piecesCount = 18;
        const players     = this.registry.get('players') || [];

        for (let i = 0; i < piecesCount; i++) {
            const r = Math.floor(i / colsPerRow);
            const c = i % colsPerRow;
            const x = sideStartX + (c * spacing);
            const y = sideStartY + (r * spacing);

            const circle = this.add.circle(0, 0, pieceRadius, 0x3399ff).setStrokeStyle(2, 0x111111);
            const label  = this.add.text(0, 0, String(i + 1), {
                fontSize: Math.floor(pieceRadius * 0.85) + 'px',
                fontFamily: 'Arial Black, sans-serif',
                color: '#ffffff'
            }).setOrigin(0.5);

            const p = this.add.container(x, y, [circle, label]);
            p.setSize(pieceRadius * 2, pieceRadius * 2);
            p.setInteractive({ useHandCursor: true, draggable: true });
            p.setDepth(9);
            p.homeX      = x;
            p.homeY      = y;
            p.isOnBoard  = false;
            p.gridRow    = -1;
            p.gridCol    = -1;
            p.pieceIndex = i;
            p.playerData = players[i] || null;
            this.input.setDraggable(p);
            this.playerPieces.add(p);
        }

        // ── Drag events ───────────────────────────────────────────
        this.input.on('dragstart', (pointer, go) => {
            go.setScale(1.05);
            go.setAlpha(0.95);
            go.setDepth(20);

            // Free board cell when lifting a placed piece
            if (go.isOnBoard && go.gridRow >= 0) {
                this.grid[go.gridRow][go.gridCol].occupied = false;
                go.isOnBoard = false;
                go.gridRow   = -1;
                go.gridCol   = -1;
                this.updateCounter();
            }
        });

        this.input.on('drag', (pointer, go, dragX, dragY) => {
            go.x = Phaser.Math.Clamp(dragX, pieceRadius, gameWidth  - pieceRadius);
            go.y = Phaser.Math.Clamp(dragY, pieceRadius, gameHeight - pieceRadius);
        });

        this.input.on('dragend', (pointer, go) => {
            const { row, col } = this.screenToGrid(go.x, go.y);
            const cell = this.getCell(row, col);

            if (cell && !cell.occupied) {
                // Snap to board cell
                this.tweens.add({ targets: go, x: cell.x, y: cell.y, duration: 120, ease: 'Power2' });
                go.isOnBoard  = true;
                go.gridRow    = row;
                go.gridCol    = col;
                cell.occupied = true;
                this.updateCounter();
            } else {
                // Return to side panel home
                this.tweens.add({ targets: go, x: go.homeX, y: go.homeY, duration: 160, ease: 'Power2' });
                go.isOnBoard = false;
                go.gridRow   = -1;
                go.gridCol   = -1;
            }

            go.setScale(1);
            go.setAlpha(1);
            go.setDepth(9);
        });

        // ── Buttons ───────────────────────────────────────────────
        const boardBottom = this.boardY + (this.ROWS * this.cellHeight);
        const btnY        = boardBottom + (btnAreaHeight / 2) + 5;
        const boardCX     = this.boardX + (this.COLS * this.cellWidth) / 2;

        this.createButton(boardCX - 170, btnY, 'START GAME', 0x228b22, 0x33aa33, () => {
            const onBoard = this.playerPieces.getChildren().filter(p => p.isOnBoard && p.gridRow >= 0);

            if (onBoard.length !== this.REQUIRED_ON_BOARD) {
                const n = onBoard.length;
                const diff = this.REQUIRED_ON_BOARD - n;
                const msg = n < this.REQUIRED_ON_BOARD
                    ? `You need ${diff} more player${diff > 1 ? 's' : ''} on the pitch.\nPlace exactly 11 to start.`
                    : `Too many players on the pitch (${n}).\nRemove ${-diff} to have exactly 11.`;
                this.showWarning(msg);
                return;
            }

            const placements = onBoard.map(p => ({ row: p.gridRow, col: p.gridCol, pieceIndex: p.pieceIndex }));
            this.cameras.main.fadeOut(400, 0, 0, 0);
            this.cameras.main.once('camerafadeoutcomplete', () => {
                this.scene.start('GameScene', { placements });
            });
        });

        this.createButton(boardCX + 170, btnY, 'RESET', 0x774444, 0xaa4444, () => {
            this.playerPieces.getChildren().forEach(p => {
                if (p.isOnBoard && p.gridRow >= 0) {
                    this.grid[p.gridRow][p.gridCol].occupied = false;
                }
                p.isOnBoard = false;
                p.gridRow   = -1;
                p.gridCol   = -1;
                this.tweens.add({ targets: p, x: p.homeX, y: p.homeY, duration: 200, ease: 'Power2' });
            });
            this.updateCounter();
        });

        this.cameras.main.fadeIn(400, 0, 0, 0);
    }

    // ── Helpers ───────────────────────────────────────────────────

    /** Draws the reserve strip above the board (left/player side) and builds slot data. */
    drawReserveArea(reserveAreaY, reserveAreaHeight) {
        // Span only the left half of the pitch (player's side)
        const halfCols    = Math.ceil(this.COLS / 2);
        const reserveW    = halfCols * this.cellWidth;
        const reserveX    = this.boardX;
        const slotCount   = this.RESERVE_SLOTS;
        const pieceRadius = Math.min(this.cellWidth, this.cellHeight) * 0.4;
        const slotRadius  = pieceRadius * 1.25;
        const slotSpacing = slotRadius * 2 + 10;
        const totalW      = slotCount * slotSpacing - 10;
        const startSlotX  = reserveX + (reserveW - totalW) / 2 + slotRadius;
        const slotCY      = reserveAreaY + reserveAreaHeight / 2 + 6; // center of strip

        const graphics = this.add.graphics();

        // Background strip
        graphics.fillStyle(0x1c1c3a, 0.85);
        graphics.fillRoundedRect(reserveX - 4, reserveAreaY, reserveW + 8, reserveAreaHeight, 8);
        graphics.lineStyle(2, 0x5555bb, 0.9);
        graphics.strokeRoundedRect(reserveX - 4, reserveAreaY, reserveW + 8, reserveAreaHeight, 8);

        // "RESERVE SQUAD" label
        this.add.text(reserveX + reserveW / 2, reserveAreaY + 4, 'RESERVE SQUAD', {
            fontSize: '13px',
            fontFamily: 'Arial, sans-serif',
            color: '#8888cc'
        }).setOrigin(0.5, 0);

        // Slot circles
        this.reserveSlots = [];
        for (let i = 0; i < slotCount; i++) {
            const x = startSlotX + i * slotSpacing;
            graphics.fillStyle(0x15152e, 0.8);
            graphics.fillCircle(x, slotCY, slotRadius);
            graphics.lineStyle(1, 0x6666aa, 0.7);
            graphics.strokeCircle(x, slotCY, slotRadius);
            this.reserveSlots.push({ x, y: slotCY, occupied: false, index: i });
        }

        // Store bounds for hit-testing
        this.reserveBounds = {
            left:   reserveX - 4,
            right:  reserveX + reserveW + 4,
            top:    reserveAreaY,
            bottom: reserveAreaY + reserveAreaHeight
        };
    }

    /** Returns the nearest free reserve slot, regardless of where the piece was dropped.
     *  Returns null only when all 7 slots are already occupied. */
    getNearestFreeReserveSlot(x, y) {
        let best = null, bestDist = Infinity;
        for (const slot of this.reserveSlots) {
            if (slot.occupied) continue;
            const dist = Phaser.Math.Distance.Between(x, y, slot.x, slot.y);
            if (dist < bestDist) { best = slot; bestDist = dist; }
        }
        return best;
    }

    /** Updates the on-board counter text and changes colour based on count. */
    updateCounter() {
        const count = this.playerPieces.getChildren().filter(p => p.isOnBoard).length;
        const color = count === 11 ? '#00ff88' : count > 11 ? '#ff4444' : '#ffffff';
        this.counterText.setText(`${count} / 11 on board`).setColor(color);
    }

    /** Shows a centred modal warning with an OK button. */
    showWarning(message) {
        if (this._warningActive) return;
        this._warningActive = true;

        const cx = this.cameras.main.width  / 2;
        const cy = this.cameras.main.height / 2;

        const shadow = this.add.rectangle(cx + 4, cy + 4, 520, 190, 0x000000, 0.5).setDepth(48);
        const border = this.add.rectangle(cx, cy, 520, 190, 0xffaa00, 1).setDepth(49);
        const bg     = this.add.rectangle(cx, cy, 516, 186, 0x1a1a2e, 1).setDepth(50);

        const msgText = this.add.text(cx, cy - 32, message, {
            fontSize: '22px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff',
            align: 'center',
            wordWrap: { width: 470 }
        }).setOrigin(0.5).setDepth(51);

        const okBtn = this.createButton(cx, cy + 62, 'OK', 0xaa6600, 0xffaa00, () => {
            [shadow, border, bg, msgText, okBtn].forEach(o => o.destroy());
            this._warningActive = false;
        });
        okBtn.setDepth(52);
    }

    createButton(x, y, label, color, hoverColor, callback) {
        const btnW = 280;
        const btnH = 60;

        const bg   = this.add.rectangle(0, 0, btnW, btnH, color).setStrokeStyle(2, 0xffffff, 0.6);
        const text = this.add.text(0, 0, label, {
            fontSize: '24px',
            fontFamily: 'Arial Black, sans-serif',
            color: '#ffffff'
        }).setOrigin(0.5);

        const container = this.add.container(x, y, [bg, text]);
        container.setSize(btnW, btnH);
        container.setInteractive({ useHandCursor: true });

        container.on('pointerover',  () => { bg.setFillStyle(hoverColor); container.setScale(1.04); });
        container.on('pointerout',   () => { bg.setFillStyle(color);      container.setScale(1);    });
        container.on('pointerdown',  () => container.setScale(0.97));
        container.on('pointerup',    () => { container.setScale(1.04); callback(); });

        return container;
    }

    drawBoard() {
        const graphics = this.add.graphics();

        // Background
        graphics.fillStyle(0x1a1a1a, 1);
        graphics.fillRect(this.boardX, this.boardY, this.COLS * this.cellWidth, this.ROWS * this.cellHeight);

        // Grid lines
        graphics.lineStyle(1, 0x444444, 1);
        for (let col = 0; col <= this.COLS; col++) {
            const x = this.boardX + (col * this.cellWidth);
            graphics.beginPath();
            graphics.moveTo(x, this.boardY);
            graphics.lineTo(x, this.boardY + this.ROWS * this.cellHeight);
            graphics.strokePath();
        }
        for (let row = 0; row <= this.ROWS; row++) {
            const y = this.boardY + (row * this.cellHeight);
            graphics.beginPath();
            graphics.moveTo(this.boardX, y);
            graphics.lineTo(this.boardX + this.COLS * this.cellWidth, y);
            graphics.strokePath();
        }

        // Board border
        graphics.lineStyle(4, 0xffffff, 1);
        graphics.strokeRect(this.boardX, this.boardY, this.COLS * this.cellWidth, this.ROWS * this.cellHeight);

        // Goal areas (outside pitch)
        const goalRows     = Math.min(this.GOAL_ROWS, this.ROWS);
        const goalCols     = Math.min(this.GOAL_COLS, this.COLS);
        const centerRow    = Math.floor(this.ROWS / 2);
        const goalStartRow = Math.max(0, centerRow - Math.floor(goalRows / 2));
        const goalHeight   = goalRows * this.cellHeight;
        const goalWidth    = goalCols * this.cellWidth;
        const goalY        = this.boardY + goalStartRow * this.cellHeight;

        const leftGoalX  = this.boardX - goalWidth;
        graphics.fillStyle(0x0033cc, 0.25);
        graphics.fillRect(leftGoalX, goalY, goalWidth, goalHeight);
        graphics.lineStyle(2, 0x0033cc, 0.6);
        graphics.strokeRect(leftGoalX, goalY, goalWidth, goalHeight);

        const rightGoalX = this.boardX + this.COLS * this.cellWidth;
        graphics.fillStyle(0xcc3300, 0.18);
        graphics.fillRect(rightGoalX, goalY, goalWidth, goalHeight);
        graphics.lineStyle(2, 0xcc3300, 0.6);
        graphics.strokeRect(rightGoalX, goalY, goalWidth, goalHeight);

        // Build grid data
        this.grid = [];
        for (let row = 0; row < this.ROWS; row++) {
            this.grid[row] = [];
            for (let col = 0; col < this.COLS; col++) {
                this.grid[row][col] = {
                    row, col,
                    x: this.boardX + col * this.cellWidth  + this.cellWidth  / 2,
                    y: this.boardY + row * this.cellHeight + this.cellHeight / 2,
                    occupied: false
                };
            }
        }
    }

    getCell(row, col) {
        if (row >= 0 && row < this.ROWS && col >= 0 && col < this.COLS) {
            return this.grid[row][col];
        }
        return null;
    }

    screenToGrid(x, y) {
        const col = Math.floor((x - this.boardX) / this.cellWidth);
        const row = Math.floor((y - this.boardY) / this.cellHeight);
        return { row, col };
    }
}
