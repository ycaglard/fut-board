/**
 * Cell
 * Represents a single cell on the board.
 * Each cell has a unique identifier and an optional list of specialties
 * that describe its properties (e.g. "goal", "penalty", "corner", "safe").
 */
class Cell {
    /**
     * @param {object} data
     * @param {string|number} data.id         - Unique cell identifier
     * @param {string[]}      [data.specialties] - List of specialty tags for this cell
     */
    constructor(data) {
        this.id          = data.id;
        this.row         = data.row ?? 0;
        this.col         = data.col ?? 0;
        this.x           = data.x   ?? 0;
        this.y           = data.y   ?? 0;
        this.occupied    = data.occupied ?? false;
        this.specialties = Array.isArray(data.specialties) ? [...data.specialties] : [];
        this.modifier    = data.modifier ?? 1;
    }

    /**
     * Returns true if this cell has the given specialty.
     * @param {string} specialty
     * @returns {boolean}
     */
    hasSpecialty(specialty) {
        return this.specialties.includes(specialty);
    }

    toString() {
        const tags = this.specialties.length ? this.specialties.join(', ') : 'none';
        return `[Cell ${this.id}] specialties: ${tags}`;
    }
}
