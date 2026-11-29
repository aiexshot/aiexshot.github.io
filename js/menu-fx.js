// Menu: when the house shoots up, the corner of "Contacts" / "Collabs" next to it is pulled up after it
// (a corner-pin deformation), then snaps back. Builds per-word keyframes from their real size.
(() => {
  const menu = document.getElementById('menu');
  if (!menu) return;
  const homeLi = menu.querySelector('a.nav-home-link')?.closest('li');
  if (!homeLi) return;
  const left = homeLi.previousElementSibling?.querySelector('a');
  const right = homeLi.nextElementSibling?.querySelector('a');

  // projective transform mapping the w x h box onto quad p[0..3] (TL, TR, BR, BL) -> CSS matrix3d
  function quadMatrix(w, h, p) {
    const [x0, y0] = p[0], [x1, y1] = p[1], [x2, y2] = p[2], [x3, y3] = p[3];
    const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    let a, b, c, d, e, f, g = 0, k = 0;
    if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
      a = x1 - x0; b = x2 - x1; c = x0; d = y1 - y0; e = y2 - y1; f = y0;
    } else {
      const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1;
      g = (sx * dy2 - dx2 * sy) / den; k = (dx1 * sy - sx * dy1) / den;
      a = x1 - x0 + g * x1; b = x3 - x0 + k * x3; c = x0;
      d = y1 - y0 + g * y1; e = y3 - y0 + k * y3; f = y0;
    }
    a /= w; d /= w; g /= w; b /= h; e /= h; k /= h;
    const n = (v) => +v.toFixed(6);
    return `matrix3d(${n(a)}, ${n(d)}, 0, ${n(g)}, ${n(b)}, ${n(e)}, 0, ${n(k)}, 0, 0, 1, 0, ${n(c)}, ${n(f)}, 0, 1)`;
  }

  // t = how far the corner is pulled (1 = fully stretched, negative = pushed past rest when it snaps back)
  const frames = [[0, 0], [55, 0], [56.3, .85], [58, 1], [62, .95], [63.2, -.22], [67.2, .09], [71.2, -.025], [75, 0], [100, 0]];
  const ease = { 56.3: 'ease-out', 58: 'ease-in-out', 62: 'cubic-bezier(.9, 0, 1, .5)', 63.2: 'cubic-bezier(.2, .7, .4, 1)', 67.2: 'cubic-bezier(.45, 0, .55, 1)', 71.2: 'cubic-bezier(.45, 0, .55, 1)' };

  const style = document.createElement('style');
  document.head.appendChild(style);

  function build() {
    let css = '';
    const make = (a, name, side) => {
      if (!a) return;
      const w = a.offsetWidth, h = a.offsetHeight;
      if (!w || !h) return;
      css += `@keyframes ${name} {\n`;
      frames.forEach(([pct, t]) => {
        const dx = 0.32 * w * t, dy = 2.2 * h * t;
        const p = side === 'r'
          ? [[-dx, -dy], [w, 0], [w, h], [-dx * 0.35, h + dy * 0.08]]   // Collabs: its top-left corner follows the house
          : [[0, 0], [w + dx, -dy], [w + dx * 0.35, h + dy * 0.08], [0, h]]; // Contacts: its top-right corner follows the house
        css += `  ${pct}% { transform: ${quadMatrix(w, h, p)};${ease[pct] ? ` animation-timing-function: ${ease[pct]};` : ''} }\n`;
      });
      css += '}\n';
      a.style.transformOrigin = '0 0';
      a.style.animationName = name;
    };
    make(right, 'home-pin-r', 'r');
    make(left, 'home-pin-l', 'l');
    style.textContent = css;
    // keep the words in step with the house animation
    requestAnimationFrame(() => {
      const all = document.getAnimations ? document.getAnimations() : [];
      const house = all.find((x) => x.animationName === 'home-liftoff');
      if (!house || house.startTime == null) return;
      all.filter((x) => x.animationName === 'home-pin-r' || x.animationName === 'home-pin-l').forEach((x) => { x.startTime = house.startTime; });
    });
  }
  build();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  window.addEventListener('resize', () => { clearTimeout(build._t); build._t = setTimeout(build, 200); });
})();
