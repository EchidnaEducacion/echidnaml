import { LitElement, html, css } from 'lit';

export class EchidnaMLCrtEchidnaMola extends LitElement {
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
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;

    let x = 100;
    let y = 100;
    let dx = 3;
    let dy = 3;
    const text = 'EchidnaML mola!';

    const animate = () => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = 'bold 40px monospace';
      ctx.fillStyle = 'lime';
      ctx.fillText(text, x, y);

      const textWidth = ctx.measureText(text).width;

      x += dx;
      y += dy;

      if (x < 0 || x + textWidth > canvas.width) dx *= -1;
      if (y < 40 || y > canvas.height) dy *= -1;

      requestAnimationFrame(animate);
    };

    animate();
  }

  render() {
    return html`<canvas></canvas>`;
  }
}

customElements.define('echidnaml-crt-echidnamola', EchidnaMLCrtEchidnaMola);
