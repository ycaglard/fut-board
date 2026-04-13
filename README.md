# Board Game - Phaser 3 Project

A game built with Phaser 3 framework.

## Getting Started

### Installation

1. Install dependencies:
```bash
npm install
```

### Running the Game

Start the development server:
```bash
npm run dev
```

This will start a local server at `http://localhost:8080` and open it in your browser.

Alternatively, just start the server without opening the browser:
```bash
npm start
```

## Project Structure

```
board-game/
├── index.html          # Main HTML file
├── package.json        # Project dependencies
├── src/
│   ├── main.js        # Game configuration and initialization
│   └── scenes/
│       └── GameScene.js # Main game scene
└── README.md          # This file
```

## Adding Assets

Create an `assets/` folder in the root directory to store images, sounds, and other game assets:

```
assets/
├── images/
├── sounds/
└── sprites/
```

Then load them in your scene's `preload()` method:
```javascript
preload() {
    this.load.image('key', 'assets/images/filename.png');
}
```

## Next Steps

- Add more scenes (MenuScene, GameOverScene, etc.)
- Load and display sprites and images
- Implement game logic in the `update()` method
- Add physics interactions
- Create game mechanics specific to your board game

## Resources

- [Phaser 3 Documentation](https://photonstorm.github.io/phaser3-docs/)
- [Phaser 3 Examples](https://phaser.io/examples)
- [Phaser Community](https://phaser.discourse.group/)
