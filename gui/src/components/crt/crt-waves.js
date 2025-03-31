import { LitElement, html, css } from 'lit';

export class EchidnaMLCrtWave extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background: black;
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

    let t = 0;

    const drawWaves = () => {
      const w = canvas.width;
      const h = canvas.height;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
      ctx.fillRect(0, 0, w, h);

      const lines = 50;
      for (let j = 0; j < lines; j++) {
        const yOffset = (j / lines) * h;
        ctx.beginPath();
        for (let x = 0; x < w; x++) {
          const y = yOffset + 20 * Math.sin((x + t * 100) * 0.01 + j);
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `hsl(${(j * 10 + t * 100) % 360}, 100%, 50%)`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      t += 0.01;
      requestAnimationFrame(drawWaves);
    };

    drawWaves();
  }

  render() {
    return html`<canvas></canvas>`;
  }
}

customElements.define('echidnaml-crt-wave', EchidnaMLCrtWave);
