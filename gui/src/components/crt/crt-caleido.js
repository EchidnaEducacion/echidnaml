import { LitElement, html, css } from 'lit';

export class EchidnaMLCrtCaleido extends LitElement {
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

    let t = 0;

    const drawKaleidoscope = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const numSegments = 12;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < numSegments; i++) {
        const angle = (i / numSegments) * Math.PI * 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        drawPattern(ctx, t);
        ctx.restore();
      }

      t += 0.01;
      requestAnimationFrame(drawKaleidoscope);
    };

    const drawPattern = (ctx, t) => {
      const r = 100 + 50 * Math.sin(t * 2);
      ctx.beginPath();
      for (let i = 0; i < Math.PI * 2; i += 0.2) {
        const x = r * Math.cos(i + t) * Math.sin(t);
        const y = r * Math.sin(i + t);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `hsl(${(t * 100) % 360}, 100%, 50%)`;
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    drawKaleidoscope();
  }

  render() {
    return html`<canvas></canvas>`;
  }
}

window.customElements.define('echidnaml-crt-caleido', EchidnaMLCrtCaleido);
