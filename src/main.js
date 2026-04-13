// Phaser game configuration
const config = {
    type: Phaser.AUTO,
    // Increased canvas to give the board and side panel more horizontal space
    width: 2000,
    height: 1000,
    parent: 'game-container',
    backgroundColor: '#2d2d2d',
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
