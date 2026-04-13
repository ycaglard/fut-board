/**
 * PlayerService
 * Responsible for fetching and querying the "players" (user accounts) collection
 * from the database. Players are the user accounts that own teams.
 *
 * In db.json the shape is:
 * {
 *   "players": [ { id, username, displayName, email, teamId }, ... ],
 *   "teams":   [ ... ]
 * }
 *
 * Swap the default `dbUrl` to point at a real endpoint when ready.
 */
class PlayerService {
    // ── Fetch ────────────────────────────────────────────────────

    /**
     * Fetches the full database document and returns the parsed player array.
     * @param {string} [dbUrl] - Path to db.json or a real REST endpoint.
     * @returns {Promise<Player[]>}
     */
    static async fetchPlayers(dbUrl = 'src/data/db.json') {
        const response = await fetch(dbUrl);

        if (!response.ok) {
            throw new Error(
                `PlayerService: request failed — ${response.status} ${response.statusText} (${dbUrl})`
            );
        }

        const json = await response.json();
        return PlayerService.parsePlayers(json);
    }

    /**
     * Fetches the full database document and returns both players and teams
     * in one round-trip. Preferred method used by BootScene.
     * @param {string} [dbUrl]
     * @returns {Promise<{ players: Player[], teams: Team[] }>}
     */
    static async fetchAll(dbUrl = 'src/data/db.json') {
        const response = await fetch(dbUrl);

        if (!response.ok) {
            throw new Error(
                `PlayerService: request failed — ${response.status} ${response.statusText} (${dbUrl})`
            );
        }

        const json = await response.json();
        return {
            players: PlayerService.parsePlayers(json),
            teams:   TeamService.parseTeams(json)
        };
    }

    // ── Parse ────────────────────────────────────────────────────

    /**
     * Parses the raw db document into an array of Player instances.
     * @param {object} json
     * @returns {Player[]}
     */
    static parsePlayers(json) {
        if (!json || !Array.isArray(json.players)) {
            console.warn('PlayerService.parsePlayers: no "players" array found', json);
            return [];
        }
        return json.players.map(raw => new Player(raw));
    }

    // ── Query helpers ────────────────────────────────────────────

    /**
     * Finds a player by their unique id.
     * @param {Player[]} players
     * @param {string} id
     * @returns {Player|null}
     */
    static getById(players, id) {
        return players.find(p => p.id === id) ?? null;
    }

    /**
     * Finds a player by their username (case-insensitive exact match).
     * @param {Player[]} players
     * @param {string} username
     * @returns {Player|null}
     */
    static getByUsername(players, username) {
        const q = username.toLowerCase();
        return players.find(p => p.username.toLowerCase() === q) ?? null;
    }

    /**
     * Finds a player by their display name (case-insensitive substring).
     * @param {Player[]} players
     * @param {string} displayName
     * @returns {Player[]}
     */
    static searchByDisplayName(players, displayName) {
        const q = displayName.toLowerCase();
        return players.filter(p => p.displayName.toLowerCase().includes(q));
    }

    /**
     * Returns all players that belong to the given teamId.
     * @param {Player[]} players
     * @param {string} teamId
     * @returns {Player[]}
     */
    static getByTeamId(players, teamId) {
        return players.filter(p => p.teamId === teamId);
    }
}
