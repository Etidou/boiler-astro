const QUERY_RESULT = 0x8866;
const QUERY_RESULT_AVAILABLE = 0x8867;
const TIME_ELAPSED_EXT = 0x88BF;

export class GpuQuery {
    constructor(gl) {
        this.gl = gl;
        this.query = null;
        this.target = TIME_ELAPSED_EXT;
        this.active = false;
        this.result = null;
        this.restore();
    }

    restore() {
        this.query = this.gl.createQuery();
        this.active = false;
        this.begun = false;
        this.result = null;
        return this;
    }

    begin() {
        if (!this.active) {
            this.gl.beginQuery(this.target, this.query);
            this.result = null;
            this.begun = true;
        }
        return this;
    }

    end() {
        if (this.begun && !this.active) {
            this.gl.endQuery(this.target);
            this.active = true;
            this.begun = false;
        }
        return this;
    }

    ready() {
        if (this.active && this.gl.getQueryParameter(this.query, QUERY_RESULT_AVAILABLE)) {
            this.active = false;
            this.result = Number(this.gl.getQueryParameter(this.query, QUERY_RESULT));
            return true;
        }
        return false;
    }

    delete() {
        if (this.query) {
            this.gl.deleteQuery(this.query);
            this.query = null;
        }
        return this;
    }
}
