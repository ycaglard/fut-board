/**
 * Player
 * Represents a single player as returned by the API.
 * Constructed from a raw API response object.
 */
class Player {
    /**
     * @param {object} data - Raw player object from the API response.
     */
    constructor(data) {
        this.id       = data.id;
        this.name     = data.name;
        this.number   = data.number;   // jersey number
        this.team     = data.team;
        this.position = data.position; // GK | DEF | MID | FWD

        // attributes arrive as an array: [{ name, value }, ...]
        // Build both a named map and preserve the original list.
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
     * Returns the overall rating (average of all attributes, rounded).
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

    toString() {
        return `[#${this.number}] ${this.name} · ${this.team} (${this.position}) OVR:${this.overall}`;
    }
}
