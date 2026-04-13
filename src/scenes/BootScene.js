/**
 * BootScene
 * First scene that runs. Fetches the full database (players + teams) via
 * PlayerService.fetchAll(), stores both collections in the Phaser game
 * registry, then hands off to MenuScene.
 *
 * Registry keys set here:
 *   'players' → Player[]   (user accounts)
 *   'teams'   → Team[]     (teams with embedded Piece squads)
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

        const loadingText = this.add.text(cx, cy, 'Loading data...', {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaaacc'
        }).setOrigin(0.5);

        PlayerService.fetchAll()
            .then(({ players, teams }) => {
                this.registry.set('players', players);
                this.registry.set('teams',   teams);
                console.log(`BootScene: loaded ${players.length} players, ${teams.length} teams.`);
                this.scene.start('MenuScene');
            })
            .catch(err => {
                console.error('BootScene: failed to load data —', err);
                loadingText
                    .setText('Failed to load data.\nStarting with empty roster.')
                    .setColor('#ff6666');

                // Graceful fallback
                this.registry.set('players', []);
                this.registry.set('teams',   []);
                this.time.delayedCall(2000, () => this.scene.start('MenuScene'));
            });
    }
}
