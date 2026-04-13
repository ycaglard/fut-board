/**
 * TeamService
 * Responsible for fetching and querying the "teams" collection from the database.
 * Each team document embeds its full squad as a "pieces" array.
 *
 * db.json shape:
 * {
 *   "players": [ ... ],
 *   "teams": [
 *     {
 *       "teamId", "teamName", "shortName", "primaryColor", "secondaryColor", "badgeUrl",
 *       "pieces": [ { "pieceId", "name", "number", "position", "attributes": [...] }, ... ]
 *     }
 *   ]
 * }
 */
class TeamService {
    // ── Fetch ────────────────────────────────────────────────────

    /**
     * Fetches and parses the teams collection from the database.
     * @param {string} [dbUrl]
     * @returns {Promise<Team[]>}
     */
    static async fetchTeams(dbUrl = 'src/data/db.json') {
        const response = await fetch(dbUrl);

        if (!response.ok) {
            throw new Error(
                `TeamService: request failed — ${response.status} ${response.statusText} (${dbUrl})`
            );
        }

        const json = await response.json();
        return TeamService.parseTeams(json);
    }

    // ── Parse ────────────────────────────────────────────────────

    /**
     * Parses a raw db document into an array of Team instances.
     * @param {object} json
     * @returns {Team[]}
     */
    static parseTeams(json) {
        if (!json || !Array.isArray(json.teams)) {
            console.warn('TeamService.parseTeams: no "teams" array found', json);
            return [];
        }
        return json.teams.map(raw => new Team(raw));
    }

    // ── Team queries ─────────────────────────────────────────────

    /**
     * Finds a team by its unique teamId.
     * @param {Team[]} teams
     * @param {string} teamId
     * @returns {Team|null}
     */
    static getTeamById(teams, teamId) {
        return teams.find(t => t.teamId === teamId) ?? null;
    }

    /**
     * Finds a team by name (case-insensitive exact match).
     * @param {Team[]} teams
     * @param {string} teamName
     * @returns {Team|null}
     */
    static getTeamByName(teams, teamName) {
        const q = teamName.toLowerCase();
        return teams.find(t => t.teamName.toLowerCase() === q) ?? null;
    }

    /**
     * Searches teams whose name contains the query string (case-insensitive).
     * @param {Team[]} teams
     * @param {string} query
     * @returns {Team[]}
     */
    static searchTeamsByName(teams, query) {
        const q = query.toLowerCase();
        return teams.filter(t => t.teamName.toLowerCase().includes(q));
    }

    // ── Piece queries (cross-team) ───────────────────────────────

    /**
     * Finds a piece across all teams by its pieceId.
     * @param {Team[]} teams
     * @param {string} pieceId
     * @returns {Piece|null}
     */
    static getPieceById(teams, pieceId) {
        for (const team of teams) {
            const piece = team.getPieceById(pieceId);
            if (piece) return piece;
        }
        return null;
    }

    /**
     * Returns all pieces across all teams whose name matches (case-insensitive substring).
     * @param {Team[]} teams
     * @param {string} name
     * @returns {Piece[]}
     */
    static getPiecesByName(teams, name) {
        return teams.flatMap(t => t.getPiecesByName(name));
    }

    /**
     * Returns all pieces for a specific team (by teamId).
     * @param {Team[]} teams
     * @param {string} teamId
     * @returns {Piece[]}
     */
    static getPiecesByTeam(teams, teamId) {
        const team = TeamService.getTeamById(teams, teamId);
        return team ? team.pieces : [];
    }

    /**
     * Returns all pieces across all teams filtered by position.
     * @param {Team[]} teams
     * @param {string} position - GK | DEF | MID | FWD
     * @returns {Piece[]}
     */
    static getPiecesByPosition(teams, position) {
        return teams.flatMap(t => t.getPiecesByPosition(position));
    }

    /**
     * Returns pieces for a given team filtered by position.
     * @param {Team[]} teams
     * @param {string} teamId
     * @param {string} position
     * @returns {Piece[]}
     */
    static getPiecesByTeamAndPosition(teams, teamId, position) {
        const team = TeamService.getTeamById(teams, teamId);
        return team ? team.getPiecesByPosition(position) : [];
    }

    /**
     * Returns every piece across all teams, each annotated with its parent team.
     * @param {Team[]} teams
     * @returns {Array<{piece: Piece, team: Team}>}
     */
    static getAllPiecesWithTeam(teams) {
        return teams.flatMap(team =>
            team.pieces.map(piece => ({ piece, team }))
        );
    }
}
