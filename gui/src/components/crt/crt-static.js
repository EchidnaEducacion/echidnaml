import { LitElement, html, css } from 'lit';

export class EchidnaMLCrtStatic extends LitElement {
    static styles = css`
    :host {
      display: block;
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background-color: black;
    }

    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `;

    firstUpdated() {
        const canvas = this.renderRoot.querySelector('canvas');
        const ctx = canvas.getContext('2d');

        const resize = () => {
            canvas.width = canvas.clientWidth;
            canvas.height = canvas.clientHeight;
        };

        window.addEventListener('resize', resize);
        resize();

        const generateNoise = () => {
            const imageData = ctx.createImageData(canvas.width, canvas.height);
            const buffer = new Uint32Array(imageData.data.buffer);
            const length = buffer.length;
            for (let i = 0; i < length; i++) {
                const value = Math.random() * 255;
                buffer[i] = (255 << 24) | (value << 16) | (value << 8) | value;
            }
            ctx.putImageData(imageData, 0, 0);
        };

        const applyGreenTint = () => {
            ctx.fillStyle = 'rgba(0, 255, 0, 0.1)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        };

        const drawScanlines = () => {
            const scanlineSpacing = 4;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            for (let i = 0; i < canvas.height; i += scanlineSpacing) {
                ctx.fillRect(0, i, canvas.width, 1);
            }
        };

        const renderFrame = () => {
            generateNoise();
            applyGreenTint();
            drawScanlines();
            requestAnimationFrame(renderFrame);
        };

        renderFrame();
    }

    render() {
        return html`<canvas></canvas>`;
    }
}

window.customElements.define('echidnaml-crt-static', EchidnaMLCrtStatic)
