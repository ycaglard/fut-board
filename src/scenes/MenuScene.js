class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MenuScene' });
    }

    create() {
        const { width, height } = this.cameras.main;
        const cx = width / 2;
        const cy = height / 2;

        // Background
        this.add.rectangle(cx, cy, width, height, 0x1a1a2e);

        // Title
        this.add.text(cx, cy - 200, 'BOARD GAME', {
            fontSize: '72px',
            fontFamily: 'Arial Black, sans-serif',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 6
        }).setOrigin(0.5);

        // Subtitle
        this.add.text(cx, cy - 120, 'Football Edition', {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaaacc'
        }).setOrigin(0.5);

        // --- Start Button ---
        const startBtn = this.createButton(cx, cy + 20, 'START', 0x228b22, 0x33aa33, () => {
            this.cameras.main.fadeOut(400, 0, 0, 0);
            this.cameras.main.once('camerafadeoutcomplete', () => {
                this.scene.start('PrepareScene');
            });
        });

        // --- Settings Button ---
        const settingsBtn = this.createButton(cx, cy + 120, 'SETTINGS', 0x444466, 0x6666aa, () => {
            // Placeholder: show "Coming soon" text briefly
            const msg = this.add.text(cx, cy + 220, 'Settings coming soon!', {
                fontSize: '22px',
                fontFamily: 'Arial, sans-serif',
                color: '#ffcc00'
            }).setOrigin(0.5).setAlpha(0);

            this.tweens.add({
                targets: msg,
                alpha: 1,
                duration: 200,
                yoyo: true,
                hold: 1200,
                onComplete: () => msg.destroy()
            });
        });

        // Fade in on enter
        this.cameras.main.fadeIn(500, 0, 0, 0);
    }

    /**
     * Creates a styled rectangular button with hover and click effects.
     * @param {number} x
     * @param {number} y
     * @param {string} label
     * @param {number} color      - normal fill color
     * @param {number} hoverColor - hover fill color
     * @param {Function} callback - called on click
     * @returns {Phaser.GameObjects.Container}
     */
    createButton(x, y, label, color, hoverColor, callback) {
        const btnW = 320;
        const btnH = 70;

        const bg = this.add.rectangle(0, 0, btnW, btnH, color, 1)
            .setStrokeStyle(2, 0xffffff, 0.6);

        const text = this.add.text(0, 0, label, {
            fontSize: '30px',
            fontFamily: 'Arial Black, sans-serif',
            color: '#ffffff'
        }).setOrigin(0.5);

        const container = this.add.container(x, y, [bg, text]);
        container.setSize(btnW, btnH);
        container.setInteractive({ useHandCursor: true });

        container.on('pointerover', () => {
            bg.setFillStyle(hoverColor);
            container.setScale(1.04);
        });

        container.on('pointerout', () => {
            bg.setFillStyle(color);
            container.setScale(1);
        });

        container.on('pointerdown', () => {
            container.setScale(0.97);
        });

        container.on('pointerup', () => {
            container.setScale(1.04);
            callback();
        });

        return container;
    }
}
