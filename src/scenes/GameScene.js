class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
        
        // Board configuration
        this.BOARD_WIDTH = 40;  // Board width in units
        this.BOARD_HEIGHT = 20; // Board height in units
        this.COLS = 14;         // Number of columns (x)
        this.ROWS = 16;         // Number of rows (y)
        // Goal area configuration (in grid cells)
        this.GOAL_ROWS = 4;     // height of goal area in cells (centered vertically)
        this.GOAL_COLS = 1;     // width of goal area in cells (from each side)
        this.RESERVE_SLOTS = 7; // max reserve squad size (matches PrepareScene)
    }

    init(data) {
        // Receive piece placements and the selected team from PrepareScene
        this.placements   = (data && Array.isArray(data.placements)) ? data.placements : [];
        this.selectedTeam = (data && data.team) ? data.team : null;
    }

    preload() {
        // Load assets here
        // Example: this.load.image('logo', 'assets/logo.png');
    }

    create() {
        // Calculate cell dimensions to fit the game canvas
        const gameWidth = this.cameras.main.width;
        const gameHeight = this.cameras.main.height;
        
        // Use a scale factor to fit the board nicely on screen
        // Reduced padding so the grid occupies more of the canvas
        const padding          = 20;
        const sidePanelWidth   = 200;
        const reserveAreaHeight = 78; // matches PrepareScene
        const reserveAreaY     = padding;

        const availableWidth  = gameWidth  - (padding * 2) - sidePanelWidth;
        const availableHeight = gameHeight - (padding * 2) - reserveAreaHeight - 8;

        // Include goal columns when computing cell width so goals sit outside the pitch
        const totalColsIncludingGoals = this.COLS + (2 * this.GOAL_COLS);

        // Calculate cell size based on total columns including goal widths
        this.cellWidth  = availableWidth  / totalColsIncludingGoals;
        this.cellHeight = availableHeight / this.ROWS;

        // Calculate board position (shift right by left goal width so goals are outside the pitch)
        const leftGoalWidth = this.GOAL_COLS * this.cellWidth;
        this.boardX = padding + leftGoalWidth;
        this.boardY = reserveAreaY + reserveAreaHeight + 8;

        // Draw reserve squad strip above the board, then the board itself
        this.drawReserveArea(reserveAreaY, reserveAreaHeight);
        this.drawBoard();

        // Cell hover tooltip — shows the stable cell ID while pointer is over the board
        this._cellTooltip = this.add.text(0, 0, '', {
            fontSize:        '11px',
            fontFamily:      'Arial, sans-serif',
            color:           '#ffffff',
            backgroundColor: '#000000cc',
            padding:         { x: 5, y: 3 }
        }).setDepth(30).setVisible(false);

        this.input.on('pointermove', (pointer) => {
            const { row, col } = this.screenToGrid(pointer.x, pointer.y);
            const cell = this.getCell(row, col);
            if (cell) {
                this._cellTooltip.setText(`Cell ${cell.id}`);
                this._cellTooltip.setPosition(pointer.x + 14, pointer.y - 28);
                this._cellTooltip.setVisible(true);
            } else {
                this._cellTooltip.setVisible(false);
            }
        });

        // Position for side panel (to the right of the board + right goal)
        const sidePanelX       = this.boardX + (this.COLS * this.cellWidth) + (this.GOAL_COLS * this.cellWidth) + 10;
        const sidePanelPadding = 10;
        const pieceRadius      = Math.min(this.cellWidth, this.cellHeight) * 0.4;

        // Create player pieces: 11 on board (from placements), rest in reserve slots
        this.playerPieces = this.add.group();
        const innerPanelWidth = sidePanelWidth - (sidePanelPadding * 2);
        const spacing         = (pieceRadius * 2) + 8;
        const colsPerRow      = Math.max(1, Math.floor(innerPanelWidth / spacing));
        const sideStartX      = sidePanelX + sidePanelPadding + pieceRadius;
        const sideStartY      = this.boardY + 40;

        // Use pieces from the selected team; fall back to registry teams[0] if missing
        const teams       = this.registry.get('teams') || [];
        const team        = this.selectedTeam || (teams.length ? teams[0] : null);
        const teamPieces  = team ? team.pieces : [];
        const piecesCount = teamPieces.length;
        const teamColor   = team ? parseInt(team.primaryColor.replace('#', '0x')) : 0x3399ff;

        // Determine which piece indices are NOT on the board — they fill reserve slots
        const boardIndices   = new Set(this.placements.map(pl => pl.pieceIndex));
        const reserveIndices = [];
        for (let idx = 0; idx < piecesCount; idx++) {
            if (!boardIndices.has(idx)) reserveIndices.push(idx);
        }

        let reserveIdx = 0;
        for (let i = 0; i < piecesCount; i++) {
            let startX, startY, isOnBoard = false, pieceIndex;

            if (i < this.placements.length) {
                // Piece was placed on board in PrepareScene
                const pl = this.placements[i];
                if (pl.isGoalCell && pl.goalSide && this.goalCells[pl.goalSide]) {
                    // GK placed in a goal cell
                    const gc = this.goalCells[pl.goalSide];
                    startX    = gc.x;
                    startY    = gc.y;
                    isOnBoard = true;
                } else {
                    const cell = this.getCell(pl.row, pl.col);
                    startX    = cell ? cell.x : sideStartX;
                    startY    = cell ? cell.y : sideStartY;
                    isOnBoard = !!cell;
                }
                pieceIndex = pl.pieceIndex !== undefined ? pl.pieceIndex : i;
            } else if (reserveIdx < this.reserveSlots.length) {
                // Non-placed pieces auto-fill reserve slots in index order
                const slot = this.reserveSlots[reserveIdx];
                startX     = slot.x;
                startY     = slot.y;
                pieceIndex = reserveIndices[reserveIdx] !== undefined ? reserveIndices[reserveIdx] : i;
                reserveIdx++;
            } else {
                // Overflow fallback
                const overflow = i - this.placements.length - this.reserveSlots.length;
                startX     = sideStartX + ((overflow % colsPerRow) * spacing);
                startY     = sideStartY + (Math.floor(overflow / colsPerRow) * spacing);
                pieceIndex = i;
            }

            const pieceData = teamPieces[pieceIndex] || null;
            const jerseyNum = pieceData ? pieceData.number : pieceIndex + 1;

            const circle = this.add.circle(0, 0, pieceRadius, teamColor).setStrokeStyle(2, 0x111111);
            const label  = this.add.text(0, 0, String(jerseyNum), {
                fontSize: Math.floor(pieceRadius * 0.85) + 'px',
                fontFamily: 'Arial Black, sans-serif',
                color: '#ffffff'
            }).setOrigin(0.5);

            const p = this.add.container(startX, startY, [circle, label]);
            p.setSize(pieceRadius * 2, pieceRadius * 2);
            p.setInteractive({ useHandCursor: true, draggable: true });
            p.setDepth(9);
            p.homeX      = startX;
            p.homeY      = startY;
            p.isOnBoard  = isOnBoard;
            p.pieceIndex = pieceIndex;
            p.pieceData  = pieceData;
            // Track which grid cell this piece currently occupies
            if (isOnBoard) {
                const snap = this.screenToGrid(startX, startY);
                p.boardRow = snap.row;
                p.boardCol = snap.col;
                // Mark the cell as occupied at game start
                const occupiedCell = this.getCell(snap.row, snap.col);
                if (occupiedCell) occupiedCell.occupied = true;
            } else {
                p.boardRow = null;
                p.boardCol = null;
            }
            this.input.setDraggable(p);
            this.playerPieces.add(p);
        }

        // ── Dice ─────────────────────────────────────────────────
        this._buildDice(sidePanelX, sidePanelWidth, gameHeight);

        // ── Selection state ───────────────────────────────────────
        // Pieces on the same row or column can be selected as a unit.
        this._selectedPieces = new Set();
        this._selectionGfx   = this.add.graphics().setDepth(11);

        // Graphics layer for move-range highlight (drawn beneath pieces)
        this._moveRangeGfx = this.add.graphics().setDepth(2);

        // ── Ball ─────────────────────────────────────────────────
        // The ball is a draggable ⚽ object that must land on a piece.
        // If dropped off a piece it returns to the previous carrier.
        this._ballCarrier     = null;
        this._prevBallCarrier = null;
        this._passGfx         = this.add.graphics().setDepth(4);
        const ballFontSize    = Math.max(10, Math.floor(Math.min(this.cellWidth, this.cellHeight) * 0.55));
        this._ballIndicator   = this.add.text(0, 0, '⚽', {
            fontSize:   ballFontSize + 'px',
            fontFamily: 'Arial, sans-serif'
        }).setOrigin(0.5).setDepth(14).setVisible(false).setInteractive({ useHandCursor: true, draggable: true });
        this.input.setDraggable(this._ballIndicator);

        // Attach ball drag events directly on the indicator
        this._ballIndicator.on('dragstart', () => {
            this._prevBallCarrier = this._ballCarrier;
            this._ballCarrier     = null; // detach during drag
            this._ballIndicator.setDepth(25);
            this._ballIndicator.setScale(1.2);
            this._highlightPassTargets();
        });

        this._ballIndicator.on('drag', (pointer, dragX, dragY) => {
            this._ballIndicator.setPosition(dragX, dragY);
        });

        this._ballIndicator.on('dragend', () => {
            this._passGfx.clear();
            this._ballIndicator.setScale(1);
            this._ballIndicator.setDepth(14);
            // Find if the ball was dropped near a piece
            const target = this._pieceNearBall();
            if (target) {
                this._attachBallTo(target);
            } else {
                // No piece nearby — return to previous carrier
                const returnTo = this._prevBallCarrier;
                if (returnTo) {
                    this.tweens.add({
                        targets:    this._ballIndicator,
                        x:          returnTo.x,
                        y:          returnTo.y,
                        duration:   200,
                        ease:       'Power2',
                        onComplete: () => this._attachBallTo(returnTo)
                    });
                }
            }
        });

        // Assign ball to the first on-board piece
        const firstPiece = this.playerPieces.getChildren().find(p => p.isOnBoard);
        if (firstPiece) this._attachBallTo(firstPiece);

        // Raise the drag threshold so a normal click never accidentally fires dragstart
        this.input.dragDistanceThreshold = 8;

        // ── Selection: per-piece left-click handler ────────────────
        this.playerPieces.getChildren().forEach(p => {
            p._wasDragged = false;

            // Left-click (not drag): selection toggle
            p.on('pointerup', (pointer) => {
                if (!pointer.leftButtonReleased()) return;
                if (p._wasDragged) {
                    p._wasDragged = false;
                    return;
                }
                if (!p.isOnBoard || p.boardRow === null) return;

                if (this._selectedPieces.has(p)) {
                    this._selectedPieces.delete(p);
                } else if (this._selectedPieces.size === 0) {
                    this._selectedPieces.add(p);
                } else {
                    const selArr  = [...this._selectedPieces];
                    const sameCol = selArr.every(s => s.boardCol === p.boardCol);
                    if (sameCol) {
                        this._selectedPieces.add(p);
                    } else {
                        this._selectedPieces.clear();
                        this._selectedPieces.add(p);
                    }
                }
                this._drawSelectionRings();
            });
        });

        // Drag visuals and behavior
        this.input.on('dragstart', (pointer, gameObject) => {
            gameObject._wasDragged = true; // suppress the pointerup toggle for this gesture
            gameObject.setScale(1.05);
            gameObject.setAlpha(0.95);
            gameObject.setDepth(20);

            // If dragging a piece that is NOT selected, clear the group and go solo
            if (!this._selectedPieces.has(gameObject)) {
                this._selectedPieces.clear();
                this._selectionGfx.clear();
            }

            // Bring all selected pieces to front
            this._selectedPieces.forEach(p => {
                if (p !== gameObject) { p.setAlpha(0.85); p.setDepth(19); }
            });

            // Show reachable cells — ball carrier is limited to 1 cell
            if (gameObject.isOnBoard && gameObject.boardRow !== null) {
                const range = (gameObject === this._ballCarrier) ? 1 : 2;
                this._highlightMoveRange(gameObject.boardRow, gameObject.boardCol, range);
            }

            // Record drag origin for every piece in the group
            gameObject._dragOriginX = gameObject.x;
            gameObject._dragOriginY = gameObject.y;
            this._selectedPieces.forEach(p => {
                p._dragOriginX = p.x;
                p._dragOriginY = p.y;
            });
        });

        this.input.on('drag', (pointer, gameObject, dragX, dragY) => {
            const clampedX = Phaser.Math.Clamp(dragX, pieceRadius, gameWidth - pieceRadius);
            const clampedY = Phaser.Math.Clamp(dragY, pieceRadius, gameHeight - pieceRadius);
            gameObject.x = clampedX;
            gameObject.y = clampedY;

            // Move all other selected pieces by the same delta as the leader
            if (this._selectedPieces.has(gameObject) && this._selectedPieces.size > 1) {
                const dx = clampedX - gameObject._dragOriginX;
                const dy = clampedY - gameObject._dragOriginY;
                this._selectedPieces.forEach(p => {
                    if (p !== gameObject) {
                        p.x = p._dragOriginX + dx;
                        p.y = p._dragOriginY + dy;
                    }
                });
            }
        });

        this.input.on('dragend', (pointer, gameObject) => {
            this._moveRangeGfx.clear();

            // Ball has its own dragend handler — skip piece logic entirely
            if (gameObject === this._ballIndicator) return;

            const { row, col } = this.screenToGrid(gameObject.x, gameObject.y);
            const targetCell   = this.getCell(row, col);

            // ── Group move (dragged piece is part of a multi-selection) ──
            if (this._selectedPieces.has(gameObject) && this._selectedPieces.size > 1) {
                const dRow = row - gameObject.boardRow;
                const dCol = col - gameObject.boardCol;

                // Compute target cells for every piece in the group
                const moves = [];
                let   valid = true;
                const selectedSet = new Set(this._selectedPieces); // copy for lookups

                for (const p of selectedSet) {
                    const tRow  = p.boardRow + dRow;
                    const tCol  = p.boardCol + dCol;
                    const tc    = this.getCell(tRow, tCol);
                    const limit = (p === this._ballCarrier) ? 1 : 2;
                    // Valid if: in bounds, within per-piece range, and target cell is free
                    // or occupied only by another piece in the same group
                    if (!tc ||
                        Math.abs(dRow) > limit || Math.abs(dCol) > limit ||
                        (tc.occupied && !selectedSet.has(this._getPieceAtCell(tRow, tCol)))) {
                        valid = false;
                        break;
                    }
                    moves.push({ piece: p, tRow, tCol, tc });
                }

                if (valid) {
                    // Free all old cells first, then occupy new ones
                    moves.forEach(({ piece }) => {
                        const old = this.getCell(piece.boardRow, piece.boardCol);
                        if (old) old.occupied = false;
                    });
                    let completed = 0;
                    moves.forEach(({ piece, tRow, tCol, tc }) => {
                        tc.occupied    = true;
                        piece.boardRow = tRow;
                        piece.boardCol = tCol;
                        this.tweens.add({
                            targets: piece, x: tc.x, y: tc.y, duration: 120, ease: 'Power2',
                            onComplete: () => { if (++completed === moves.length) this._drawSelectionRings(); }
                        });
                    });
                } else {
                    // Snap all back to their original cells
                    selectedSet.forEach(p => {
                        const origin = this.getCell(p.boardRow, p.boardCol);
                        if (origin) this.tweens.add({
                            targets: p, x: origin.x, y: origin.y, duration: 160, ease: 'Power2',
                            onComplete: () => this._drawSelectionRings()
                        });
                    });
                }

                this._selectedPieces.forEach(p => { p.setAlpha(1); p.setDepth(9); });
                gameObject.setScale(1);
                return;
            }

            // ── Single piece move ──────────────────────────────────
            const cell = targetCell;

            // Check if drop is within the allowed move range and the target is free
            // Ball carrier is limited to 1 cell of movement
            const moveLimit = (gameObject === this._ballCarrier) ? 1 : 2;
            const inRange = cell &&
                gameObject.isOnBoard &&
                gameObject.boardRow !== null &&
                Math.abs(row - gameObject.boardRow) <= moveLimit &&
                Math.abs(col - gameObject.boardCol) <= moveLimit &&
                !cell.occupied;

            if (inRange) {
                // Free the old cell, occupy the new one
                const oldCell = this.getCell(gameObject.boardRow, gameObject.boardCol);
                if (oldCell) oldCell.occupied = false;
                cell.occupied = true;
                this.tweens.add({
                    targets: gameObject,
                    x: cell.x,
                    y: cell.y,
                    duration: 120,
                    ease: 'Power2',
                    onComplete: () => this._drawSelectionRings()
                });
                gameObject.isOnBoard = true;
                gameObject.boardRow  = row;
                gameObject.boardCol  = col;
            } else if (gameObject.isOnBoard && gameObject.boardRow !== null) {
                // Snap back to previous board cell
                const origin = this.getCell(gameObject.boardRow, gameObject.boardCol);
                if (origin) {
                    this.tweens.add({
                        targets: gameObject,
                        x: origin.x,
                        y: origin.y,
                        duration: 160,
                        ease: 'Power2'
                    });
                }
            } else if (cell && !gameObject.isOnBoard) {
                // First-time placement from reserve — only if the target cell is free
                if (!cell.occupied) {
                    cell.occupied = true;
                    this.tweens.add({
                        targets: gameObject,
                        x: cell.x,
                        y: cell.y,
                        duration: 120,
                        ease: 'Power2'
                    });
                    gameObject.isOnBoard = true;
                    gameObject.boardRow  = row;
                    gameObject.boardCol  = col;
                } else if (gameObject.homeX !== undefined) {
                    this.tweens.add({
                        targets: gameObject,
                        x: gameObject.homeX,
                        y: gameObject.homeY,
                        duration: 160,
                        ease: 'Power2'
                    });
                }
            } else if (gameObject.homeX !== undefined) {
                this.tweens.add({
                    targets: gameObject,
                    x: gameObject.homeX,
                    y: gameObject.homeY,
                    duration: 160,
                    ease: 'Power2'
                });
                gameObject.isOnBoard = false;
            }

            gameObject.setScale(1);
            gameObject.setAlpha(1);
            gameObject.setDepth(10);
        });
    }

    // ── Dice ──────────────────────────────────────────────────────

    /** Dot positions (0-indexed) for each face value 1-6.
     *  Each entry is an array of [cx, cy] in a 3×3 grid (0..2). */
    static get DICE_DOTS() {
        return {
            1: [[1,1]],
            2: [[0,0],[2,2]],
            3: [[0,0],[1,1],[2,2]],
            4: [[0,0],[2,0],[0,2],[2,2]],
            5: [[0,0],[2,0],[1,1],[0,2],[2,2]],
            6: [[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]]
        };
    }

    /**
     * Draws the dice face on a Graphics object within a square of size `s`
     * centred at (cx, cy).
     */
    _drawDiceFace(graphics, value, cx, cy, s) {
        // Clear previous face (only the die face region)
        graphics.clear();

        // Die body
        const pad = 4;
        graphics.fillStyle(0xffffff, 1);
        graphics.fillRoundedRect(cx - s/2 + pad, cy - s/2 + pad, s - pad*2, s - pad*2, 8);
        graphics.lineStyle(2, 0x333333, 1);
        graphics.strokeRoundedRect(cx - s/2 + pad, cy - s/2 + pad, s - pad*2, s - pad*2, 8);

        // Dots
        const dotR    = s * 0.07;
        const inner   = (s - pad*2) * 0.7;
        const step    = inner / 2;
        const originX = cx - inner/2;
        const originY = cy - inner/2;

        graphics.fillStyle(0x111111, 1);
        for (const [gx, gy] of GameScene.DICE_DOTS[value]) {
            graphics.fillCircle(originX + gx * step, originY + gy * step, dotR);
        }
    }

    /**
     * Builds the dice UI in the side panel.
     * @param {number} panelX  - left edge of the side panel
     * @param {number} panelW  - width of the side panel
     * @param {number} gameH   - total game height (used to anchor near bottom)
     */
    _buildDice(panelX, panelW, gameH) {
        const cx    = panelX + panelW / 2;  // horizontal centre of panel
        const diceS = Math.min(panelW - 24, 90); // die size

        // Position dice area in the lower portion of the side panel
        const diceAreaY = gameH - 20 - diceS;
        const diceCY    = diceAreaY + diceS / 2;

        // Interactive hit zone the same size as the die (sits behind the graphics)
        const diceHit = this.add.rectangle(cx, diceCY, diceS, diceS)
            .setInteractive({ useHandCursor: true })
            .setDepth(4);

        // Graphics layer for the die face
        const diceGfx = this.add.graphics().setDepth(5);
        this._diceGfx  = diceGfx;
        this._diceValue = 1;
        this._drawDiceFace(diceGfx, 1, cx, diceCY, diceS);

        diceHit.on('pointerover',  () => { if (!this._diceRolling) diceGfx.setAlpha(0.8); });
        diceHit.on('pointerout',   () => diceGfx.setAlpha(1));
        diceHit.on('pointerdown',  () => { if (!this._diceRolling) this._rollDice(cx, diceCY, diceS); });
    }

    /** Animates the dice roll then settles on a random 1-6 result. */
    _rollDice(cx, cy, diceS) {
        this._diceRolling = true;

        const result   = Phaser.Math.Between(1, 6);
        const ticks    = 14;       // number of face-flips during animation
        const duration = 700;      // total animation time (ms)
        let   count    = 0;

        const flip = () => {
            count++;
            const showing = count < ticks
                ? Phaser.Math.Between(1, 6)
                : result;
            this._drawDiceFace(this._diceGfx, showing, cx, cy, diceS);
            this._diceValue = showing;

            if (count < ticks) {
                // Speed starts slow, accelerates, then decelerates toward the end
                const progress = count / ticks;
                const delay    = 30 + Math.round(Math.sin(progress * Math.PI) * -20 + 20);
                this.time.delayedCall(delay, flip);
            } else {
                this._diceRolling = false;
            }
        };

        this.time.delayedCall(0, flip);
    }

    drawReserveArea(reserveAreaY, reserveAreaHeight) {
        // Identical to PrepareScene — left half of the pitch width
        const halfCols    = Math.ceil(this.COLS / 2);
        const reserveW    = halfCols * this.cellWidth;
        const reserveX    = this.boardX;
        const slotCount   = this.RESERVE_SLOTS;
        const pieceRadius = Math.min(this.cellWidth, this.cellHeight) * 0.4;
        const slotRadius  = pieceRadius * 1.25;
        const slotSpacing = slotRadius * 2 + 10;
        const totalW      = slotCount * slotSpacing - 10;
        const startSlotX  = reserveX + (reserveW - totalW) / 2 + slotRadius;
        const slotCY      = reserveAreaY + reserveAreaHeight / 2 + 6;

        const graphics = this.add.graphics();

        graphics.fillStyle(0x1c1c3a, 0.85);
        graphics.fillRoundedRect(reserveX - 4, reserveAreaY, reserveW + 8, reserveAreaHeight, 8);
        graphics.lineStyle(2, 0x5555bb, 0.9);
        graphics.strokeRoundedRect(reserveX - 4, reserveAreaY, reserveW + 8, reserveAreaHeight, 8);

        this.add.text(reserveX + reserveW / 2, reserveAreaY + 4, 'RESERVE SQUAD', {
            fontSize: '13px',
            fontFamily: 'Arial, sans-serif',
            color: '#8888cc'
        }).setOrigin(0.5, 0);

        this.reserveSlots = [];
        for (let i = 0; i < slotCount; i++) {
            const x = startSlotX + i * slotSpacing;
            graphics.fillStyle(0x15152e, 0.8);
            graphics.fillCircle(x, slotCY, slotRadius);
            graphics.lineStyle(1, 0x6666aa, 0.7);
            graphics.strokeCircle(x, slotCY, slotRadius);
            this.reserveSlots.push({ x, y: slotCY, index: i });
        }
    }

    drawBoard() {
        const graphics = this.add.graphics();
        
        // Draw board background
        graphics.fillStyle(0x1a1a1a, 1);
        graphics.fillRect(
            this.boardX, 
            this.boardY, 
            this.COLS * this.cellWidth, 
            this.ROWS * this.cellHeight
        );

        // Paint 2×2-cell quadrants in alternating shades of green.
        // (qr + qc) even → light shade, odd → dark shade.
        const quadW       = this.cellWidth  * 2;
        const quadH       = this.cellHeight * 2;
        const quadCols    = Math.floor(this.COLS / 2); // 7
        const quadRows    = Math.floor(this.ROWS / 2); // 8
        const greenLight  = 0x2d6e2d;
        const greenDark   = 0x1e4d1e;
        for (let qr = 0; qr < quadRows; qr++) {
            for (let qc = 0; qc < quadCols; qc++) {
                const shade = ((qr + qc) % 2 === 0) ? greenLight : greenDark;
                graphics.fillStyle(shade, 1);
                graphics.fillRect(
                    this.boardX + qc * quadW,
                    this.boardY + qr * quadH,
                    quadW,
                    quadH
                );
            }
        }

        // Draw grid lines
        graphics.lineStyle(1, 0xffffff, 0.25);
        
        // Draw vertical lines (columns)
        for (let col = 0; col <= this.COLS; col++) {
            const x = this.boardX + (col * this.cellWidth);
            graphics.beginPath();
            graphics.moveTo(x, this.boardY);
            graphics.lineTo(x, this.boardY + (this.ROWS * this.cellHeight));
            graphics.strokePath();
        }
        
        // Draw horizontal lines (rows)
        for (let row = 0; row <= this.ROWS; row++) {
            const y = this.boardY + (row * this.cellHeight);
            graphics.beginPath();
            graphics.moveTo(this.boardX, y);
            graphics.lineTo(this.boardX + (this.COLS * this.cellWidth), y);
            graphics.strokePath();
        }
        
        // Draw board border (thicker)
        graphics.lineStyle(4, 0xffffff, 1);
        graphics.strokeRect(
            this.boardX, 
            this.boardY, 
            this.COLS * this.cellWidth, 
            this.ROWS * this.cellHeight
        );

        // Draw goal areas (centered vertically on left and right sides)
        const goalRows = Math.min(this.GOAL_ROWS, this.ROWS);
        const goalCols = Math.min(this.GOAL_COLS, this.COLS);
        const centerRow = Math.floor(this.ROWS / 2);
        const goalStartRow = Math.max(0, centerRow - Math.floor(goalRows / 2));
        const goalHeight = goalRows * this.cellHeight;
        const goalWidth = goalCols * this.cellWidth;
        const goalY = this.boardY + (goalStartRow * this.cellHeight);

        // Left goal (outside the pitch to the left)
        const leftGoalX = this.boardX - goalWidth;
        graphics.fillStyle(0x0033cc, 0.25);
        graphics.fillRect(leftGoalX, goalY, goalWidth, goalHeight);
        graphics.lineStyle(2, 0x0033cc, 0.6);
        graphics.strokeRect(leftGoalX, goalY, goalWidth, goalHeight);

        // Right goal (outside the pitch to the right)
        const rightGoalX = this.boardX + (this.COLS * this.cellWidth);
        graphics.fillStyle(0xcc3300, 0.18);
        graphics.fillRect(rightGoalX, goalY, goalWidth, goalHeight);
        graphics.lineStyle(2, 0xcc3300, 0.6);
        graphics.strokeRect(rightGoalX, goalY, goalWidth, goalHeight);
        
        // Pre-compute which (row, col) positions carry the CROSS specialty.
        // Mirrors the exact same pattern used to draw the arrow decorations below.
        const crossCells = new Set();
        for (let r = 0; r <= 4; r++) {
            const leftEndCol    = 4 - r;
            const rightStartCol = 9 + r;
            const topRow        = r;
            const bottomRow     = this.ROWS - 1 - r;
            for (let c = 0; c <= leftEndCol; c++) {
                crossCells.add(`${topRow},${c}`);
                crossCells.add(`${bottomRow},${c}`);
            }
            for (let c = rightStartCol; c < this.COLS; c++) {
                crossCells.add(`${topRow},${c}`);
                crossCells.add(`${bottomRow},${c}`);
            }
        }

        // HEADER + SHOOT cells: rows 6-9 at col 0 (id = row*COLS) and col 1 (one to the right).
        // Rows 7 & 8 are the innermost (centre of goal mouth) → higher multipliers.
        const lastCol = this.COLS - 1; // 13
        const headerCells = {
            // Left goal mouth (col 0 = closest, col 1 = one step in)
            '6,0': 3, '7,0': 4, '8,0': 4, '9,0': 3,
            '6,1': 1, '7,1': 2, '8,1': 2, '9,1': 1,
            // Right goal mouth (col 13 = closest, col 12 = one step in)
            [`6,${lastCol}`]: 3, [`7,${lastCol}`]: 4, [`8,${lastCol}`]: 4, [`9,${lastCol}`]: 3,
            [`6,${lastCol - 1}`]: 1, [`7,${lastCol - 1}`]: 2, [`8,${lastCol - 1}`]: 2, [`9,${lastCol - 1}`]: 1
        };

        // SHOOT-only cells — two columns near the left goal mouth.
        // Set 1: col 2, rows 4-11  → modifiers: -3 -2 -1 0 0 -1 -2 -3
        // Set 2: col 3, rows 5-10  → modifiers: -4 -3 -2 -2 -3 -4
        // Sets 3 & 4: mirrored on the right (col 11 mirrors col 2, col 10 mirrors col 3)
        const shootCells = {
            // Left side
            '4,2': -3, '5,2': -2, '6,2': -1, '7,2':  0,
            '8,2':  0, '9,2': -1, '10,2': -2, '11,2': -3,
            '5,3': -4, '6,3': -3, '7,3': -2,
            '8,3': -2, '9,3': -3, '10,3': -4,
            // Right side (col 11 mirrors col 2, col 10 mirrors col 3)
            '4,11': -3, '5,11': -2, '6,11': -1, '7,11':  0,
            '8,11':  0, '9,11': -1, '10,11': -2, '11,11': -3,
            '5,10': -4, '6,10': -3, '7,10': -2,
            '8,10': -2, '9,10': -3, '10,10': -4
        };

        // Store grid data for later use
        this.grid = [];
        for (let row = 0; row < this.ROWS; row++) {
            this.grid[row] = [];
            for (let col = 0; col < this.COLS; col++) {
                const key         = `${row},${col}`;
                const isHeader    = key in headerCells;
                const isShootOnly = !isHeader && (key in shootCells);
                const isCross     = crossCells.has(key);
                const specialties = [];
                if (isCross)     specialties.push('CROSS');
                if (isHeader)    specialties.push('HEADER', 'SHOOT');
                if (isShootOnly) specialties.push('SHOOT');
                this.grid[row][col] = new Cell({
                    id:          row * this.COLS + col,
                    row:         row,
                    col:         col,
                    x:           this.boardX + (col * this.cellWidth)  + (this.cellWidth  / 2),
                    y:           this.boardY + (row * this.cellHeight) + (this.cellHeight / 2),
                    occupied:    false,
                    specialties: specialties,
                    modifier:    isHeader    ? headerCells[key]
                               : isShootOnly ? shootCells[key]
                               : 1
                });
            }
        }
 
        // Goalkeeper cells — one per goal, centered vertically (mirrors PrepareScene)
        const gkCellY = goalY + (goalHeight - this.cellHeight) / 2;
        this.goalCells = {
            left:  { x: leftGoalX  + goalWidth / 2, y: gkCellY + this.cellHeight / 2 },
            right: { x: rightGoalX + goalWidth / 2, y: gkCellY + this.cellHeight / 2 }
        };

        // Arrow decorations: chevron pattern from the top 5 rows and bottom 5 rows.
        // Row r (0-4): left cols 0..(4-r), right cols (9+r)..13  — arrows point inward (▼ / ▲).
        // Bottom is symmetrical: row (15-r) mirrors row r.
        const arrowStyle = {
            fontSize:   Math.floor(Math.min(this.cellWidth, this.cellHeight) * 0.45) + 'px',
            fontFamily: 'Arial, sans-serif',
            color:      '#ffffff55'
        };
        for (let r = 0; r <= 4; r++) {
            const leftEndCol    = 4 - r;   // last left column for this row offset
            const rightStartCol = 9 + r;   // first right column for this row offset
            const topRow        = r;
            const bottomRow     = this.ROWS - 1 - r;

            for (let c = 0; c <= leftEndCol; c++) {
                const tc = this.grid[topRow][c];
                this.add.text(tc.x, tc.y, '▼', arrowStyle).setOrigin(0.5).setDepth(1);
                const bc = this.grid[bottomRow][c];
                this.add.text(bc.x, bc.y, '▲', arrowStyle).setOrigin(0.5).setDepth(1);
            }
            for (let c = rightStartCol; c < this.COLS; c++) {
                const tc = this.grid[topRow][c];
                this.add.text(tc.x, tc.y, '▼', arrowStyle).setOrigin(0.5).setDepth(1);
                const bc = this.grid[bottomRow][c];
                this.add.text(bc.x, bc.y, '▲', arrowStyle).setOrigin(0.5).setDepth(1);
            }
        }

        // HEADER / SHOOT cell decorations — highlight background, multiplier label, header symbol.
        const headerGfx    = this.add.graphics().setDepth(1);
        const fontSize     = Math.max(8, Math.floor(Math.min(this.cellWidth, this.cellHeight) * 0.28));
        const symbolSize   = Math.max(8, Math.floor(Math.min(this.cellWidth, this.cellHeight) * 0.32));
        for (const [key, mod] of Object.entries(headerCells)) {
            const [r, c]   = key.split(',').map(Number);
            const cell     = this.grid[r][c];
            const cellLeft = this.boardX + c * this.cellWidth;
            const cellTop  = this.boardY + r * this.cellHeight;

            // Warm amber background tint — brighter for higher multipliers
            const alpha = 0.12 + (mod / 4) * 0.18;
            headerGfx.fillStyle(0xffaa00, alpha);
            headerGfx.fillRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);

            // Header symbol (⚽ rendered as text) — top of cell
            this.add.text(cell.x, cellTop + this.cellHeight * 0.22, '⚽', {
                fontSize:   symbolSize + 'px',
                fontFamily: 'Arial, sans-serif'
            }).setOrigin(0.5).setDepth(2);

            // Multiplier label — bottom of cell
            this.add.text(cell.x, cellTop + this.cellHeight * 0.72, `+${mod}`, {
                fontSize:   fontSize + 'px',
                fontFamily: 'Arial Black, sans-serif',
                color:      '#ffdd44',
                stroke:     '#000000',
                strokeThickness: 2
            }).setOrigin(0.5).setDepth(2);
        }

        // SHOOT-only cell decorations — cool blue tint, target symbol, negative modifier label.
        const shootGfx = this.add.graphics().setDepth(1);
        for (const [key, mod] of Object.entries(shootCells)) {
            const [r, c]   = key.split(',').map(Number);
            const cell     = this.grid[r][c];
            const cellLeft = this.boardX + c * this.cellWidth;
            const cellTop  = this.boardY + r * this.cellHeight;

            // Blue tint — denser for higher-magnitude modifiers
            const alpha = 0.08 + (Math.abs(mod) / 4) * 0.18;
            shootGfx.fillStyle(0x0088ff, alpha);
            shootGfx.fillRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);

            // Target / shoot symbol — top of cell
            this.add.text(cell.x, cellTop + this.cellHeight * 0.22, '🎯', {
                fontSize:   symbolSize + 'px',
                fontFamily: 'Arial, sans-serif'
            }).setOrigin(0.5).setDepth(2);

            // Modifier label — bottom of cell (0 shown as '0')
            const label = mod === 0 ? '0' : `${mod}`;
            this.add.text(cell.x, cellTop + this.cellHeight * 0.72, label, {
                fontSize:   fontSize + 'px',
                fontFamily: 'Arial Black, sans-serif',
                color:      '#66ccff',
                stroke:     '#000000',
                strokeThickness: 2
            }).setOrigin(0.5).setDepth(2);
        }
    }
    
    /**
     * Attaches the ball to the given piece and repositions the ⚽ indicator.
     */
    _attachBallTo(piece) {
        this._ballCarrier = piece;
        this._updateBallPosition();
        this._ballIndicator.setVisible(true);
    }

    /** Repositions the ⚽ overlay to the top-right corner of the current carrier. */
    _updateBallPosition() {
        if (!this._ballCarrier) return;
        const offset = Math.min(this.cellWidth, this.cellHeight) * 0.28;
        this._ballIndicator.setPosition(
            this._ballCarrier.x + offset,
            this._ballCarrier.y - offset
        );
    }

    /**
     * Highlights all on-board pieces as valid pass targets while the ball is being dragged.
     */
    _highlightPassTargets() {
        this._passGfx.clear();
        this.playerPieces.getChildren().forEach(p => {
            if (!p.isOnBoard || p.boardRow === null) return;
            if (p === this._prevBallCarrier) return; // exclude current carrier
            const cellLeft = this.boardX + p.boardCol * this.cellWidth;
            const cellTop  = this.boardY + p.boardRow * this.cellHeight;
            this._passGfx.fillStyle(0x00ff88, 0.22);
            this._passGfx.fillRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);
            this._passGfx.lineStyle(2, 0x00ff88, 0.85);
            this._passGfx.strokeRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);
        });
    }

    /**
     * Returns the on-board piece closest to the ball's current screen position,
     * if it's within half a cell width. Used to determine the drop target.
     */
    _pieceNearBall() {
        const bx       = this._ballIndicator.x;
        const by       = this._ballIndicator.y;
        const snapDist = Math.min(this.cellWidth, this.cellHeight) * 0.7;
        let   best     = null;
        let   bestDist = Infinity;
        this.playerPieces.getChildren().forEach(p => {
            if (!p.isOnBoard) return;
            const d = Phaser.Math.Distance.Between(bx, by, p.x, p.y);
            if (d < snapDist && d < bestDist) { bestDist = d; best = p; }
        });
        return best;
    }

    /**
     * Draws a glowing ring around every piece currently in _selectedPieces.
     * Clears all rings first so this is always safe to call.
     */
    _drawSelectionRings() {
        this._selectionGfx.clear();
        this._selectedPieces.forEach(p => {
            this._selectionGfx.lineStyle(3, 0xffff00, 0.9);
            this._selectionGfx.strokeCircle(p.x, p.y, Math.min(this.cellWidth, this.cellHeight) * 0.44);
        });
    }

    /**
     * Returns the player piece container currently occupying (row, col), or null.
     */
    _getPieceAtCell(row, col) {
        return this.playerPieces.getChildren().find(
            p => p.isOnBoard && p.boardRow === row && p.boardCol === col
        ) || null;
    }

    /**
     * Highlights all cells reachable from (originRow, originCol) within
     * a Chebyshev distance of `range` (square radius, includes diagonals).
     */
    _highlightMoveRange(originRow, originCol, range) {
        this._moveRangeGfx.clear();
        for (let r = originRow - range; r <= originRow + range; r++) {
            for (let c = originCol - range; c <= originCol + range; c++) {
                if (r === originRow && c === originCol) continue; // skip own cell
                const cell = this.getCell(r, c);
                if (!cell) continue;
                const cellLeft = this.boardX + c * this.cellWidth;
                const cellTop  = this.boardY + r * this.cellHeight;
                if (cell.occupied) {
                    // Blocked — red tint
                    this._moveRangeGfx.fillStyle(0xff3333, 0.25);
                    this._moveRangeGfx.fillRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);
                    this._moveRangeGfx.lineStyle(1, 0xff3333, 0.6);
                    this._moveRangeGfx.strokeRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);
                } else {
                    // Free — white tint
                    this._moveRangeGfx.fillStyle(0xffffff, 0.18);
                    this._moveRangeGfx.fillRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);
                    this._moveRangeGfx.lineStyle(1, 0xffffff, 0.55);
                    this._moveRangeGfx.strokeRect(cellLeft + 1, cellTop + 1, this.cellWidth - 2, this.cellHeight - 2);
                }
            }
        }
    }

    // Helper method to get cell at grid position
    getCell(row, col) {
        if (row >= 0 && row < this.ROWS && col >= 0 && col < this.COLS) {
            return this.grid[row][col];
        }
        return null;
    }
    
    // Helper method to convert screen coordinates to grid position
    screenToGrid(x, y) {
        const col = Math.floor((x - this.boardX) / this.cellWidth);
        const row = Math.floor((y - this.boardY) / this.cellHeight);
        return { row, col };
    }

    update() {
        // Keep the ball indicator pinned to the carrier every frame (handles dragging too)
        if (this._ballCarrier && this._ballIndicator) {
            this._updateBallPosition();
        }
    }
}
