import { LitElement, html, css } from 'lit';

export class EchidnaMLCrtJulia extends LitElement {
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

    let zoom = 1;
    let offsetX = 0;
    let offsetY = 0;
    let time = 0;

    const drawJuliaSet = () => {
      const w = canvas.width;
      const h = canvas.height;
      const imageData = ctx.createImageData(w, h);
      const data = imageData.data;

      const cRe = Math.cos(time * 0.002) * 0.7885;
      const cIm = Math.sin(time * 0.001) * 0.7885;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let zx = 1.5 * (x - w / 2) / (0.5 * zoom * w) + offsetX;
          let zy = (y - h / 2) / (0.5 * zoom * h) + offsetY;
          let i = 0;
          const maxIter = 300;
          while (zx * zx + zy * zy < 4 && i < maxIter) {
            const tmp = zx * zx - zy * zy + cRe;
            zy = 2.0 * zx * zy + cIm;
            zx = tmp;
            i++;
          }
          const p = (y * w + x) * 4;
          const col = i === maxIter ? 0 : (i / maxIter) * 255;
          data[p] = col;
          data[p + 1] = col;
          data[p + 2] = col;
          data[p + 3] = 255;
        }
      }

      ctx.putImageData(imageData, 0, 0);
      time += 1;
      requestAnimationFrame(drawJuliaSet);
    };

    drawJuliaSet();
  }

  render() {
    return html`<canvas></canvas>`;
  }
}

customElements.define('echidnaml-crt-julia', EchidnaMLCrtJulia);
