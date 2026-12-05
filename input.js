export class InputHandler {
    constructor() {
        this.keys = new Set();
        this.pressed = new Set();

        window.addEventListener('keydown', (event) => {
            if (!this.keys.has(event.code)) this.pressed.add(event.code);
            this.keys.add(event.code);
        });
        window.addEventListener('keyup', (event) => {
            this.keys.delete(event.code);
        });
        window.addEventListener('blur', () => {
            this.keys.clear();
            this.pressed.clear();
        });
    }

    isDown(code) {
        return this.keys.has(code);
    }

    consumePressed(code) {
        if (!this.pressed.has(code)) return false;
        this.pressed.delete(code);
        return true;
    }

    press(code) {
        this.pressed.add(code);
    }
}
