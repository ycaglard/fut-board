// Phaser game configuration
const config = {
    type: Phaser.AUTO,
    width: 2000,
    height: 1000,
    parent: 'game-container',
    backgroundColor: '#2d2d2d',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 2000,
        height: 1000
    },
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 0 },
            debug: false
        }
    },
    scene: [BootScene, MenuScene, PrepareScene, GameScene]
};

// Create the game instance
const game = new Phaser.Game(config);
