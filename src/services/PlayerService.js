/**
 * PlayerService
 * Simulates fetching player data from a remote API.
 * Swap the default `apiUrl` to point at a real endpoint when ready.
 */
class PlayerService {
    /**
     * Fetches and parses player data from the given URL.
     * The URL can be a local JSON file (development) or a real REST endpoint (production).
     *
     * Expected response shape:
     * {
     *   "players": [ { id, name, position, attributes: { speed, strength, ... } }, ... ]
     * }
     *
     * @param {string} [apiUrl] - API endpoint or local JSON path.
     * @returns {Promise<Player[]>}
     */
    static async fetchPlayers(apiUrl = 'src/data/players.json') {
        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error(
                `PlayerService: request failed — ${response.status} ${response.statusText} (${apiUrl})`
            );
        }

        const json = await response.json();
        return PlayerService.parse(json);
    }

    /**
     * Parses a raw API response object into an array of Player instances.
     *
     * @param {object} json - The parsed JSON from the API.
     * @returns {Player[]}
     */
    static parse(json) {
        if (!json || !Array.isArray(json.players)) {
            console.warn('PlayerService.parse: unexpected response shape', json);
            return [];
        }

        return json.players.map(raw => new Player(raw));
    }
}
