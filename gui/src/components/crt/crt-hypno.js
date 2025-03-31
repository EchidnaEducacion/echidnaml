import { LitElement, html, css } from 'lit';

export class EchidnaMLHypno extends LitElement {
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

    const drawHypno = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.02);

      const rings = 30;
      for (let i = 0; i < rings; i++) {
        const radius = 20 + i * 15;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 2; a += 0.1) {
          const x = Math.cos(a + t * 0.05 + i) * radius;
          const y = Math.sin(a + t * 0.05 + i) * radius;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = `hsl(${(t * 20 + i * 15) % 360}, 100%, 60%)`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
      t += 1;
      requestAnimationFrame(drawHypno);
    };

    drawHypno();
  }

  render() {
    return html`<canvas></canvas>`;
  }
}

customElements.define('echidnaml-crt-hypno', EchidnaMLHypno);
