import { LitElement, html, css } from 'lit';

export class EchidnaMLLissajous extends LitElement {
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

    const drawLissajous = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(0, 0, w, h);

      ctx.beginPath();
      const a = 3, b = 2;
      const delta = t * 0.02;

      for (let i = 0; i <= 1000; i++) {
        const angle = (i / 1000) * Math.PI * 2;
        const x = cx + Math.sin(a * angle + delta) * cx * 0.4;
        const y = cy + Math.sin(b * angle) * cy * 0.4;
        ctx.lineTo(x, y);
      }

      ctx.strokeStyle = `hsl(${t % 360}, 100%, 50%)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      t += 1;
      requestAnimationFrame(drawLissajous);
    };

    drawLissajous();
  }

  render() {
    return html`<canvas></canvas>`;
  }
}

customElements.define('echidnaml-crt-lissajous', EchidnaMLLissajous);
