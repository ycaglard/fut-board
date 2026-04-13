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

        // Position for side panel (to the right of the board + right goal)
        const sidePanelX       = this.boardX + (this.COLS * this.cellWidth) + (this.GOAL_COLS * this.cellWidth) + 10;
        const sidePanelPadding = 10;
        const pieceRadius      = Math.min(this.cellWidth, this.cellHeight) * 0.4;

        // Ball piece (yellow, constrained to board during drag)
        const startRow  = Math.floor(this.ROWS / 2);
        const startCol  = Math.floor(this.COLS / 2);
        const startCell = this.getCell(startRow, startCol);
        this.piece = this.add.circle(startCell.x, startCell.y, pieceRadius, 0xffcc00);
        this.piece.setStrokeStyle(2, 0x333333);
        this.piece.setInteractive({ useHandCursor: true, draggable: true });
        this.piece.setDepth(10);
        this.input.setDraggable(this.piece);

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
                const pl   = this.placements[i];
                const cell = this.getCell(pl.row, pl.col);
                startX     = cell ? cell.x : sideStartX;
                startY     = cell ? cell.y : sideStartY;
                isOnBoard  = !!cell;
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
            this.input.setDraggable(p);
            this.playerPieces.add(p);
        }

        // Drag visuals and behavior
        this.input.on('dragstart', (pointer, gameObject) => {
            gameObject.setScale(1.05);
            gameObject.setAlpha(0.95);
            gameObject.setDepth(20);
        });

        this.input.on('drag', (pointer, gameObject, dragX, dragY) => {
            gameObject.x = Phaser.Math.Clamp(dragX, pieceRadius, gameWidth - pieceRadius);
            gameObject.y = Phaser.Math.Clamp(dragY, pieceRadius, gameHeight - pieceRadius);
        });

        this.input.on('dragend', (pointer, gameObject) => {
            // If dropped inside board, snap to nearest cell center
            const { row, col } = this.screenToGrid(gameObject.x, gameObject.y);
            const cell = this.getCell(row, col);
            if (cell) {
                this.tweens.add({
                    targets: gameObject,
                    x: cell.x,
                    y: cell.y,
                    duration: 120,
                    ease: 'Power2'
                });
                gameObject.isOnBoard = true;
            } else if (gameObject.homeX !== undefined) {
                // Return side piece to its home position
                this.tweens.add({
                    targets: gameObject,
                    x: gameObject.homeX,
                    y: gameObject.homeY,
                    duration: 160,
                    ease: 'Power2'
                });
                gameObject.isOnBoard = false;
            } else {
                // For non-side pieces, snap back to nearest cell if possible
                if (cell) {
                    this.tweens.add({ targets: gameObject, x: cell.x, y: cell.y, duration: 120 });
                }
            }
            gameObject.setScale(1);
            gameObject.setAlpha(1);
            gameObject.setDepth(10);
        });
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
        
        // Draw grid lines
        graphics.lineStyle(1, 0x444444, 1);
        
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
        
        // Store grid data for later use
        this.grid = [];
        for (let row = 0; row < this.ROWS; row++) {
            this.grid[row] = [];
            for (let col = 0; col < this.COLS; col++) {
                this.grid[row][col] = {
                    row: row,
                    col: col,
                    x: this.boardX + (col * this.cellWidth) + (this.cellWidth / 2),
                    y: this.boardY + (row * this.cellHeight) + (this.cellHeight / 2),
                    occupied: false
                };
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
        // Game loop - runs every frame
    }
}
