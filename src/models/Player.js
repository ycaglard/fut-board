/**
 * Player
 * Represents a user account as stored in the "players" collection of db.json.
 * A Player owns a team (referenced by teamId). The actual board pieces live
 * inside the Team document and are accessed via TeamService.
 */
class Player {
    /**
     * @param {object} data - Raw player object from db.json players array.
     */
    constructor(data) {
        this.id          = data.id;
        this.username    = data.username    || '';
        this.displayName = data.displayName || data.username || '';
        this.email       = data.email       || '';
        this.teamId      = data.teamId      || null; // FK → Team.teamId
    }

    toString() {
        return `[${this.id}] ${this.displayName} (@${this.username}) · team: ${this.teamId}`;
    }
}
