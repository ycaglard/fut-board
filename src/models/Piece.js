/**
 * Piece
 * Represents a single player piece on the board as stored inside a Team document.
 * Constructed from a raw piece object within the db.json teams[].pieces array.
 */
class Piece {
    /**
     * @param {object} data  - Raw piece object from db.json
     * @param {string} teamId - The parent team's id (injected during parsing)
     */
    constructor(data, teamId) {
        this.pieceId  = data.pieceId;
        this.teamId   = teamId;
        this.name     = data.name;
        this.number   = data.number;   // jersey number
        this.position = data.position; // GK | DEF | MID | FWD

        // attributes stored as [{ name, value }, ...]
        this.attributeList = Array.isArray(data.attributes) ? data.attributes : [];
        this._attrMap      = {};
        for (const attr of this.attributeList) {
            this._attrMap[attr.name] = attr.value;
        }

        this.speed     = this._attrMap.speed     ?? 5;
        this.strength  = this._attrMap.strength  ?? 5;
        this.dribbling = this._attrMap.dribbling ?? 5;
        this.passing   = this._attrMap.passing   ?? 5;
        this.shooting  = this._attrMap.shooting  ?? 5;
        this.defending = this._attrMap.defending ?? 5;
        this.stamina   = this._attrMap.stamina   ?? 5;
    }

    /**
     * Overall rating — average of all attributes, rounded.
     * @returns {number}
     */
    get overall() {
        if (this.attributeList.length === 0) return 5;
        const total = this.attributeList.reduce((sum, a) => sum + a.value, 0);
        return Math.round(total / this.attributeList.length);
    }

    /**
     * Key→value map of all attributes for easy iteration.
     * @returns {object}
     */
    get attributeMap() {
        return { ...this._attrMap };
    }

    /**
     * Returns the value of a specific attribute by name.
     * @param {string} attrName
     * @returns {number|null}
     */
    getAttribute(attrName) {
        return this._attrMap[attrName] ?? null;
    }

    toString() {
        return `[${this.pieceId}] #${this.number} ${this.name} · ${this.position} OVR:${this.overall}`;
    }
}
