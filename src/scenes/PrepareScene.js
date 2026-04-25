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

        // Currently selected team
        this._selectedTeam     = null;
        // Dropdown open/close state
        this._dropdownOpen     = false;
        // Phaser group holding piece containers; rebuilt on team change
        this._dropdownItems    = [];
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

        // ── Side panel dimensions (shared by dropdown + pieces) ──
        const sidePanelX      = this.boardX + (this.COLS * this.cellWidth) + (this.GOAL_COLS * this.cellWidth) + 10;
        const sidePanelPadding = 10;
        const pieceRadius    = Math.min(this.cellWidth, this.cellHeight) * 0.4;
        const innerPanelWidth = sidePanelWidth - (sidePanelPadding * 2);
        const spacing        = (pieceRadius * 2) + 8;
        const colsPerRow     = Math.max(1, Math.floor(innerPanelWidth / spacing));
        const sideStartX     = sidePanelX + sidePanelPadding + pieceRadius;

        // Store layout constants needed later by _spawnPieces / dropdown
        this._layout = {
            sidePanelX, sidePanelPadding, sidePanelWidth,
            pieceRadius, innerPanelWidth, spacing, colsPerRow, sideStartX
        };

        // ── Team selector dropdown ────────────────────────────────
        const teams = this.registry.get('teams') || [];
        this._selectedTeam = teams[0] || null;
        this._buildTeamDropdown(sidePanelX, sidePanelWidth, this.boardY, teams);

        // Piece panel starts below dropdown (dropdown occupies ~52px)
        const sideStartY = this.boardY + 52 + 16;
        this._layout.sideStartY = sideStartY;

        // Label above piece list
        this._piecesLabel = this.add.text(
            sidePanelX + (sidePanelWidth / 2) - sidePanelPadding,
            this.boardY + 52 + 2,
            'Players',
            { fontSize: '15px', fontFamily: 'Arial, sans-serif', color: '#aaaacc' }
        ).setOrigin(0.5, 0).setDepth(1);

        // ── Piece group (populated by _spawnPieces) ───────────────
        this.playerPieces = this.add.group();

        // ── Drag events (registered once, work for any spawned piece) ──
        // pieceRadius is already declared above in this scope

        this.input.on('dragstart', (pointer, go) => {
            if (!go.isPiece) return;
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

            // Free goal cell when lifting a GK from it
            if (go.isOnGoalCell && go.goalCell) {
                go.goalCell.occupied = false;
                go.isOnGoalCell = false;
                go.isOnBoard    = false;
                go.goalCell     = null;
                this.updateCounter();
            }
        });

        this.input.on('drag', (pointer, go, dragX, dragY) => {
            if (!go.isPiece) return;
            go.x = Phaser.Math.Clamp(dragX, pieceRadius, gameWidth  - pieceRadius);
            go.y = Phaser.Math.Clamp(dragY, pieceRadius, gameHeight - pieceRadius);
        });

        this.input.on('dragend', (pointer, go) => {
            if (!go.isPiece) return;

            // Check goal cell first – only GK pieces may snap here
            const goalCell = this.screenToGoalCell(go.x, go.y);
            if (goalCell && !goalCell.occupied) {
                if (go.pieceData && go.pieceData.position === 'GK') {
                    this.tweens.add({ targets: go, x: goalCell.x, y: goalCell.y, duration: 120, ease: 'Power2' });
                    go.isOnBoard    = true;
                    go.isOnGoalCell = true;
                    go.goalCell     = goalCell;
                    go.gridRow      = -1;
                    go.gridCol      = -1;
                    goalCell.occupied = true;
                    this.updateCounter();
                } else {
                    // Non-GK piece – reject back home
                    this.tweens.add({ targets: go, x: go.homeX, y: go.homeY, duration: 160, ease: 'Power2' });
                }
                go.setScale(1);
                go.setAlpha(1);
                go.setDepth(9);
                return;
            }

            const { row, col } = this.screenToGrid(go.x, go.y);
            const cell = this.getCell(row, col);

            if (cell && !cell.occupied) {
                // Snap to board cell
                this.tweens.add({ targets: go, x: cell.x, y: cell.y, duration: 120, ease: 'Power2' });
                go.isOnBoard    = true;
                go.isOnGoalCell = false;
                go.goalCell     = null;
                go.gridRow      = row;
                go.gridCol      = col;
                cell.occupied   = true;
                this.updateCounter();
            } else {
                // Return to side panel home
                this.tweens.add({ targets: go, x: go.homeX, y: go.homeY, duration: 160, ease: 'Power2' });
                go.isOnBoard    = false;
                go.isOnGoalCell = false;
                go.goalCell     = null;
                go.gridRow      = -1;
                go.gridCol      = -1;
            }

            go.setScale(1);
            go.setAlpha(1);
            go.setDepth(9);
        });

        // Spawn pieces for the initially selected team
        this._spawnPieces(this._selectedTeam);

        // ── Buttons ───────────────────────────────────────────────
        const boardBottom = this.boardY + (this.ROWS * this.cellHeight);
        const btnY        = boardBottom + (btnAreaHeight / 2) + 5;
        const boardCX     = this.boardX + (this.COLS * this.cellWidth) / 2;

        this.createButton(boardCX - 170, btnY, 'START GAME', 0x228b22, 0x33aa33, () => {
            const onBoard = this.playerPieces.getChildren().filter(p => p.isOnBoard);

            if (onBoard.length !== this.REQUIRED_ON_BOARD) {
                const n = onBoard.length;
                const diff = this.REQUIRED_ON_BOARD - n;
                const msg = n < this.REQUIRED_ON_BOARD
                    ? `You need ${diff} more player${diff > 1 ? 's' : ''} on the pitch.\nPlace exactly 11 to start.`
                    : `Too many players on the pitch (${n}).\nRemove ${-diff} to have exactly 11.`;
                this.showWarning(msg);
                return;
            }

            const placements = onBoard.map(p => ({ row: p.gridRow, col: p.gridCol, pieceIndex: p.pieceIndex, isGoalCell: p.isOnGoalCell || false, goalSide: p.goalCell ? p.goalCell.side : null }));
            this.cameras.main.fadeOut(400, 0, 0, 0);
            this.cameras.main.once('camerafadeoutcomplete', () => {
                this.scene.start('GameScene', { placements, team: this._selectedTeam });
            });
        });

        this.createButton(boardCX + 170, btnY, 'RESET', 0x774444, 0xaa4444, () => {
            this.playerPieces.getChildren().forEach(p => {
                if (p.isOnBoard && p.gridRow >= 0) {
                    this.grid[p.gridRow][p.gridCol].occupied = false;
                }
                if (p.isOnGoalCell && p.goalCell) {
                    p.goalCell.occupied = false;
                }
                p.isOnBoard    = false;
                p.isOnGoalCell = false;
                p.goalCell     = null;
                p.gridRow      = -1;
                p.gridCol      = -1;
                this.tweens.add({ targets: p, x: p.homeX, y: p.homeY, duration: 200, ease: 'Power2' });
            });
            this.updateCounter();
        });

        this.cameras.main.fadeIn(400, 0, 0, 0);
    }

    // ── Team dropdown ─────────────────────────────────────────────

    /**
     * Builds a Phaser-native dropdown for team selection above the side panel.
     * @param {number} x        - left edge of side panel
     * @param {number} w        - width of side panel
     * @param {number} y        - top of side panel (board Y)
     * @param {Team[]} teams
     */
    _buildTeamDropdown(x, w, y, teams) {
        const btnH   = 40;
        const btnW   = w - 8;
        const btnX   = x + w / 2;
        const btnY   = y + btnH / 2 + 4;
        const depth  = 30;

        // ── Selected-state button ─────────────────────────────────
        const selBg = this.add.rectangle(btnX, btnY, btnW, btnH, 0x2a2a4a)
            .setStrokeStyle(1.5, 0x7777cc)
            .setInteractive({ useHandCursor: true })
            .setDepth(depth);

        const selLabel = this.add.text(btnX - btnW / 2 + 10, btnY, '', {
            fontSize: '14px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff'
        }).setOrigin(0, 0.5).setDepth(depth + 1);

        const chevron = this.add.text(btnX + btnW / 2 - 14, btnY, '▾', {
            fontSize: '16px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaaacc'
        }).setOrigin(0.5).setDepth(depth + 1);

        // Update the label to show the current team
        const refreshLabel = () => {
            selLabel.setText(this._selectedTeam ? this._selectedTeam.teamName : '— Select team —');
        };
        refreshLabel();

        // ── Dropdown list (hidden by default) ────────────────────
        const itemH   = 36;
        const listY   = btnY + btnH / 2;
        const listBg  = this.add.rectangle(
            btnX, listY + (teams.length * itemH) / 2,
            btnW, teams.length * itemH,
            0x1e1e3a
        ).setStrokeStyle(1, 0x5555aa).setDepth(depth + 2).setVisible(false);

        const itemObjects = teams.map((team, idx) => {
            const iy = listY + idx * itemH + itemH / 2;

            const bg = this.add.rectangle(btnX, iy, btnW, itemH, 0x1e1e3a)
                .setStrokeStyle(0.5, 0x444477)
                .setInteractive({ useHandCursor: true })
                .setDepth(depth + 3)
                .setVisible(false);

            // Colour swatch
            const swatch = this.add.rectangle(
                btnX - btnW / 2 + 16, iy,
                14, 20,
                parseInt(team.primaryColor.replace('#', '0x'))
            ).setDepth(depth + 4).setVisible(false);

            const label = this.add.text(btnX - btnW / 2 + 30, iy, team.teamName, {
                fontSize: '13px',
                fontFamily: 'Arial, sans-serif',
                color: '#ffffff'
            }).setOrigin(0, 0.5).setDepth(depth + 4).setVisible(false);

            bg.on('pointerover',  () => bg.setFillStyle(0x333366));
            bg.on('pointerout',   () => bg.setFillStyle(0x1e1e3a));
            bg.on('pointerdown',  () => {
                this._selectedTeam = team;
                refreshLabel();
                this._closeDropdown(listBg, itemObjects);
                this._dropdownOpen = false;
                // Rebuild pieces for the chosen team
                this._clearBoardAndPieces();
                this._spawnPieces(team);
            });

            return { bg, swatch, label };
        });

        this._dropdownItems = itemObjects;

        // Toggle open/close on button click
        selBg.on('pointerdown', () => {
            if (this._dropdownOpen) {
                this._closeDropdown(listBg, itemObjects);
                this._dropdownOpen = false;
            } else {
                this._openDropdown(listBg, itemObjects);
                this._dropdownOpen = true;
            }
        });

        this._dropdownClose = () => {
            this._closeDropdown(listBg, itemObjects);
            this._dropdownOpen = false;
        };
    }

    _openDropdown(listBg, items) {
        listBg.setVisible(true);
        items.forEach(({ bg, swatch, label }) => {
            bg.setVisible(true);
            swatch.setVisible(true);
            label.setVisible(true);
        });
    }

    _closeDropdown(listBg, items) {
        listBg.setVisible(false);
        items.forEach(({ bg, swatch, label }) => {
            bg.setVisible(false);
            swatch.setVisible(false);
            label.setVisible(false);
        });
    }

    // ── Pieces ────────────────────────────────────────────────────

    /**
     * Destroys all existing pieces (and clears occupied board cells),
     * then spawns fresh pieces from the given team.
     * @param {Team|null} team
     */
    _spawnPieces(team) {
        const { pieceRadius, colsPerRow, spacing, sideStartX, sideStartY } = this._layout;
        const pieces = team ? team.pieces : [];

        this.playerPieces.getChildren().forEach(p => p.destroy());
        this.playerPieces.clear(true, true);

        pieces.forEach((piece, i) => {
            const r = Math.floor(i / colsPerRow);
            const c = i % colsPerRow;
            const x = sideStartX + (c * spacing);
            const y = sideStartY + (r * spacing);

            // Use team primary colour tinted slightly
            const fillColor = team
                ? parseInt(team.primaryColor.replace('#', '0x'))
                : 0x3399ff;

            const circle = this.add.circle(0, 0, pieceRadius, fillColor).setStrokeStyle(2, 0x111111);
            const label  = this.add.text(0, 0, String(piece.number), {
                fontSize: Math.floor(pieceRadius * 0.85) + 'px',
                fontFamily: 'Arial Black, sans-serif',
                color: '#ffffff'
            }).setOrigin(0.5);

            const p = this.add.container(x, y, [circle, label]);
            p.setSize(pieceRadius * 2, pieceRadius * 2);
            p.setInteractive({ useHandCursor: true, draggable: true });
            p.setDepth(9);
            p.isPiece       = true; // flag used by drag handlers
            p.homeX         = x;
            p.homeY         = y;
            p.isOnBoard     = false;
            p.isOnGoalCell  = false;
            p.goalCell      = null;
            p.gridRow       = -1;
            p.gridCol       = -1;
            p.pieceIndex    = i;
            p.pieceData     = piece;   // full Piece instance
            this.input.setDraggable(p);
            this.playerPieces.add(p);
        });

        this.updateCounter();
    }

    /**
     * Resets board occupancy and removes all existing piece containers.
     */
    _clearBoardAndPieces() {
        // Free occupied grid cells
        if (this.grid) {
            for (let row = 0; row < this.ROWS; row++) {
                for (let col = 0; col < this.COLS; col++) {
                    this.grid[row][col].occupied = false;
                }
            }
        }
        // Free reserve slots
        if (this.reserveSlots) {
            this.reserveSlots.forEach(s => { s.occupied = false; });
        }
        // Free goal cells
        if (this.goalCells) {
            this.goalCells.forEach(c => { c.occupied = false; });
        }
        this.playerPieces.getChildren().forEach(p => p.destroy());
        this.playerPieces.clear(true, true);
        this.updateCounter();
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

        // Alternating green quadrants (2×2 cells each)
        const quadW      = this.cellWidth  * 2;
        const quadH      = this.cellHeight * 2;
        const quadCols   = Math.floor(this.COLS / 2); // 7
        const quadRows   = Math.floor(this.ROWS / 2); // 8
        const greenLight = 0x2d6e2d;
        const greenDark  = 0x1e4d1e;
        for (let qr = 0; qr < quadRows; qr++) {
            for (let qc = 0; qc < quadCols; qc++) {
                graphics.fillStyle(((qr + qc) % 2 === 0) ? greenLight : greenDark, 1);
                graphics.fillRect(this.boardX + qc * quadW, this.boardY + qr * quadH, quadW, quadH);
            }
        }

        // Grid lines
        graphics.lineStyle(1, 0xffffff, 0.25);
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

        // Goalkeeper cells – one per goal area, centered vertically
        const gkCellY = goalY + (goalHeight - this.cellHeight) / 2;
        graphics.lineStyle(2, 0xffffff, 0.9);
        graphics.strokeRect(leftGoalX,  gkCellY, goalWidth, this.cellHeight);
        graphics.strokeRect(rightGoalX, gkCellY, goalWidth, this.cellHeight);
        this.add.text(leftGoalX  + goalWidth / 2, gkCellY + this.cellHeight / 2, 'GK', {
            fontSize: '10px', fontFamily: 'Arial Black, sans-serif', color: '#ffffff'
        }).setOrigin(0.5).setDepth(1);
        this.add.text(rightGoalX + goalWidth / 2, gkCellY + this.cellHeight / 2, 'GK', {
            fontSize: '10px', fontFamily: 'Arial Black, sans-serif', color: '#ffffff'
        }).setOrigin(0.5).setDepth(1);
        this.goalCells = [
            { x: leftGoalX  + goalWidth / 2, y: gkCellY + this.cellHeight / 2, side: 'left',  occupied: false },
            { x: rightGoalX + goalWidth / 2, y: gkCellY + this.cellHeight / 2, side: 'right', occupied: false }
        ];
    }

    getCell(row, col) {
        if (row >= 0 && row < this.ROWS && col >= 0 && col < this.COLS) {
            return this.grid[row][col];
        }
        return null;
    }

    screenToGoalCell(x, y) {
        if (!this.goalCells) return null;
        const hw = this.cellWidth  / 2;
        const hh = this.cellHeight / 2;
        for (const cell of this.goalCells) {
            if (Math.abs(x - cell.x) <= hw && Math.abs(y - cell.y) <= hh) {
                return cell;
            }
        }
        return null;
    }

    screenToGrid(x, y) {
        const col = Math.floor((x - this.boardX) / this.cellWidth);
        const row = Math.floor((y - this.boardY) / this.cellHeight);
        return { row, col };
    }
}
