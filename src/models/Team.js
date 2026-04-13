/**
 * Team
 * Represents a team document as stored in db.json.
 * Each team owns an ordered list of Piece instances (its squad).
 */
class Team {
    /**
     * @param {object} data - Raw team object from db.json
     */
    constructor(data) {
        this.teamId        = data.teamId;
        this.teamName      = data.teamName;
        this.shortName     = data.shortName     || '';
        this.primaryColor  = data.primaryColor  || '#ffffff';
        this.secondaryColor = data.secondaryColor || '#000000';
        this.badgeUrl      = data.badgeUrl      || null;

        // Parse nested pieces into Piece instances
        this.pieces = Array.isArray(data.pieces)
            ? data.pieces.map(p => new Piece(p, this.teamId))
            : [];
    }

    // ── Piece queries ────────────────────────────────────────────

    /**
     * Returns a Piece by its pieceId.
     * @param {string} pieceId
     * @returns {Piece|null}
     */
    getPieceById(pieceId) {
        return this.pieces.find(p => p.pieceId === pieceId) ?? null;
    }

    /**
     * Returns pieces whose name matches (case-insensitive substring).
     * @param {string} name
     * @returns {Piece[]}
     */
    getPiecesByName(name) {
        const q = name.toLowerCase();
        return this.pieces.filter(p => p.name.toLowerCase().includes(q));
    }

    /**
     * Returns pieces filtered by position (GK | DEF | MID | FWD).
     * @param {string} position
     * @returns {Piece[]}
     */
    getPiecesByPosition(position) {
        return this.pieces.filter(p => p.position === position.toUpperCase());
    }

    /**
     * Returns the piece with the given jersey number.
     * @param {number} number
     * @returns {Piece|null}
     */
    getPieceByNumber(number) {
        return this.pieces.find(p => p.number === number) ?? null;
    }

    /**
     * Returns all pieces sorted by overall rating descending.
     * @returns {Piece[]}
     */
    getPiecesSortedByOverall() {
        return [...this.pieces].sort((a, b) => b.overall - a.overall);
    }

    toString() {
        return `[${this.teamId}] ${this.teamName} (${this.shortName}) — ${this.pieces.length} pieces`;
    }
}
