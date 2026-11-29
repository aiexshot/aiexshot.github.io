// Top edge of the tile panels: columns start at different heights - the middle ones close to the top,
// the outer ones lower (max ~35px, plus a little randomness). Works for CSS grids and the JS masonry grids.
(() => {
  const SELECTORS = (document.currentScript && document.currentScript.dataset.targets) || '#gallery-grid, #rig-grid, .feature-stage';
  const MAX = 35, JITTER = 7;

  function arrange(box) {
    const OVERLAY = '.focus-blur, [aria-hidden="true"]';   // overlays (e.g. the Rig blur) are not tiles
    const kids = [...box.children].filter((el) => el.offsetParent !== null && el.offsetWidth > 0 && !el.matches(OVERLAY));
    const overlays = [...box.children].filter((el) => el.matches(OVERLAY));
    if (!kids.length) return;
    // group the tiles into columns by their left edge
    const lefts = [...new Set(kids.map((el) => Math.round(el.offsetLeft / 8)))].sort((a, b) => a - b);
    const sig = lefts.join(',');
    if (box._arcSig !== sig) {
      box._arcSig = sig;
      const n = lefts.length, mid = (n - 1) / 2;
      box._arcOff = {};
      lefts.forEach((l, i) => {
        const d = mid ? Math.abs(i - mid) / mid : 0;
        box._arcOff[l] = n > 1 ? Math.round(MAX * Math.pow(d, 1.4) + Math.random() * JITTER) : 0;
      });
    }
    let max = 0;
    kids.forEach((el) => {
      const off = box._arcOff[Math.round(el.offsetLeft / 8)] || 0;
      max = Math.max(max, off);
      const val = off ? `0 ${off}px` : '';
      if (el.style.translate !== val) el.style.translate = val;
    });
    const pad = max + 'px';
    if (box.style.marginBottom !== pad) box.style.marginBottom = pad;   // room for the lowered columns
    // overlays stay in place but reach down over the lowered columns too
    overlays.forEach((o) => { if (o.style.translate) o.style.translate = ''; const b = (-max) + 'px'; if (o.style.bottom !== b) o.style.bottom = b; });
  }

  document.querySelectorAll(SELECTORS).forEach((box) => {
    let queued = false;
    const run = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; arrange(box); }); };
    run();
    if (window.ResizeObserver) new ResizeObserver(run).observe(box);
    new MutationObserver(run).observe(box, { childList: true, subtree: false, attributes: true, attributeFilter: ['style'], attributeOldValue: false });
    // masonry moves tiles by changing their left/top: watch the tiles' style too
    new MutationObserver((list) => { if (list.some((m) => m.target !== box && m.target.parentElement === box)) run(); })
      .observe(box, { subtree: true, attributes: true, attributeFilter: ['style'] });
    window.addEventListener('load', run);
  });
})();
