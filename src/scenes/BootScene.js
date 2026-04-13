/**
 * BootScene
 * First scene that runs. Fetches player data from the API (via PlayerService),
 * stores the result in the Phaser game registry so every subsequent scene can
 * access it via  this.registry.get('players'), then hands off to MenuScene.
 */
class BootScene extends Phaser.Scene {
    constructor() {
        super({ key: 'BootScene' });
    }

    create() {
        const { width, height } = this.cameras.main;
        const cx = width  / 2;
        const cy = height / 2;

        // Simple loading indicator
        this.add.rectangle(cx, cy, width, height, 0x1a1a2e);

        const loadingText = this.add.text(cx, cy, 'Loading players...', {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaaacc'
        }).setOrigin(0.5);

        PlayerService.fetchPlayers()
            .then(players => {
                this.registry.set('players', players);
                console.log(`PlayerService: loaded ${players.length} players.`);
                this.scene.start('MenuScene');
            })
            .catch(err => {
                console.error('PlayerService: failed to load player data —', err);
                loadingText.setText('Failed to load player data.\nStarting with empty roster.')
                    .setColor('#ff6666');

                // Graceful fallback: start anyway with an empty roster
                this.registry.set('players', []);
                this.time.delayedCall(2000, () => this.scene.start('MenuScene'));
            });
    }
}
