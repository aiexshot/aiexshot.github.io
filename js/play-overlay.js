// Shows a "PLAY" label over any video player that has stopped while it is on screen.
// Clicking the label (or the video under it) starts the video again.
(() => {
  const CHECK_MS = 500;       // how often players are checked
  const STOPPED_TICKS = 1;    // how many checks in a row a player must be stopped before PLAY appears

  const css = document.createElement('style');
  css.textContent = `
    button.play-overlay.play-overlay {
      position: absolute !important; left: 50% !important; top: 50% !important;
      transform: translate(-50%, -50%) scale(calc(var(--s, 1) * .9)) !important;
      z-index: 30 !important; display: block !important;
      width: 130px !important; height: 130px !important; padding: 0 !important; margin: 0 !important;
      border: 0 !important; border-radius: 50% !important; cursor: pointer !important;
      background: transparent !important; box-shadow: none !important;
      filter: drop-shadow(0 10px 22px rgba(0, 0, 0, .45)) !important;
      opacity: 0 !important; pointer-events: none !important;
      transition: opacity .25s ease, transform .25s ease, filter .2s ease !important;
    }
    button.play-overlay.play-overlay .po-bubble {
      position: absolute; inset: 0; display: block; border-radius: 50%;
      background: url("images/play_button.png") center / contain no-repeat;
      transform-origin: 50% 60%;
    }
    /* soap/foam bubble poked by a finger: it wobbles and deforms, the icon breathes like a fisheye lens */
    button.play-overlay.play-overlay.is-visible .po-bubble { animation: po-jelly 2.6s ease-in-out infinite; filter: url(#po-fisheye); }
    button.play-overlay.play-overlay:hover .po-bubble { animation-duration: 1.3s; }
    @keyframes po-jelly {
      0%   { transform: scale(1, 1) rotate(0); }
      5%   { transform: scale(1.12, .86) rotate(-2deg); }
      11%  { transform: scale(.9, 1.1) rotate(2deg); }
      17%  { transform: scale(1.07, .93) rotate(-1.5deg); }
      23%  { transform: scale(.95, 1.05) rotate(1deg); }
      29%  { transform: scale(1.03, .97) rotate(-.6deg); }
      35%  { transform: scale(.985, 1.015) rotate(.3deg); }
      42%, 100% { transform: scale(1, 1) rotate(0); }
    }
    button.play-overlay.play-overlay.is-visible { opacity: 1 !important; pointer-events: auto !important; transform: translate(-50%, -50%) scale(var(--s, 1)) !important; }
    button.play-overlay.play-overlay:hover { filter: drop-shadow(0 10px 22px rgba(0, 0, 0, .45)) brightness(1.07) !important; transform: translate(-50%, -50%) scale(calc(var(--s, 1) * 1.05)) !important; }
    button.play-overlay.play-overlay:focus-visible { outline: 2px solid #fff !important; outline-offset: 4px !important; }
    @media (prefers-reduced-motion: reduce) { button.play-overlay.play-overlay .po-bubble { animation: none !important; filter: none !important; } }
  `;
  document.head.appendChild(css);

  // Fisheye lens filter: a radial displacement map whose strength pulses in sync with the wobble
  (() => {
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (x - N / 2) / (N / 2), dy = (y - N / 2) / (N / 2), r = Math.hypot(dx, dy);
      const f = r < 1 ? (1 - r * r) : 0, i = (y * N + x) * 4;
      img.data[i] = 128 - 127 * dx * f; img.data[i + 1] = 128 - 127 * dy * f; img.data[i + 2] = 128; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    svg.innerHTML = `<filter id="po-fisheye" x="-15%" y="-15%" width="130%" height="130%" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
      <feImage href="${c.toDataURL()}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G">
        <animate attributeName="scale" dur="2.6s" repeatCount="indefinite"
          values="0;.22;-.14;.1;-.05;.02;0;0" keyTimes="0;.06;.12;.18;.25;.33;.42;1"/>
      </feDisplacementMap></filter>`;
    (document.body || document.documentElement).appendChild(svg);
  })();

  const overlays = new WeakMap();
  const stoppedTicks = new WeakMap();

  const skip = (v) => v.classList.contains('logo-anim') || v.closest('.site-logo, #container') || v.dataset.previewIdle === '1' || v.dataset.swapping === '1';  // swapping = quality switch in progress

  function overlayFor(v) {
    let btn = overlays.get(v);
    if (btn && btn.isConnected) return btn;
    const host = v.closest('.video-js') || v.parentElement;
    if (!host) return null;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'play-overlay';
    btn.setAttribute('aria-label', 'Play video');
    btn.innerHTML = '<span class="po-bubble" aria-hidden="true"></span>';
    btn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      hide(v);
      const p = v.play();
      if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => show(v)); });
    });
    host.appendChild(btn);
    overlays.set(v, btn);
    return btn;
  }

  function show(v) {
    // Gallery tiles: no PLAY button - a circular loader shows while the video loads or is stuck, and it retries by itself
    const pin = v.closest('#gallery .pin');
    if (pin) {
      pin.classList.add('is-buffering');
      if (v.paused) { v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
      return;
    }
    const b = overlayFor(v); if (!b) return;
    // shrink the label on small players so it always fits inside
    const host = b.parentElement, w = b.offsetWidth || 130;
    b.style.setProperty('--s', Math.min(1, (host.clientWidth * 0.8) / w, (host.clientHeight * 0.6) / (b.offsetHeight || 130)).toFixed(3));
    b.classList.add('is-visible');
  }
  function hide(v) { const b = overlays.get(v); if (b) b.classList.remove('is-visible'); const pin = v.closest('#gallery .pin'); if (pin) pin.classList.remove('is-buffering'); stoppedTicks.set(v, 0); }

  function onScreen(v) {
    const r = v.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return false;
    const vh = window.innerHeight, vw = window.innerWidth;
    const visibleH = Math.min(r.bottom, vh) - Math.max(r.top, 0);
    const visibleW = Math.min(r.right, vw) - Math.max(r.left, 0);
    return visibleH > r.height * 0.4 && visibleW > r.width * 0.4;
  }

  function isStopped(v) {
    if (v.ended && !v.loop) return false;
    if (v.paused) return true;
    // playing in theory, but stuck without data (buffering that never recovers)
    return v.readyState < 3 && v.networkState === 2 && v._stuckSince && (Date.now() - v._stuckSince > 4000);
  }

  // remember when a player started waiting for data
  document.addEventListener('waiting', (e) => { if (e.target.tagName === 'VIDEO') e.target._stuckSince = Date.now(); }, true);
  // a player that is paused (by the visitor or because it stopped) shows PLAY right away
  document.addEventListener('pause', (e) => {
    const v = e.target;
    if (v.tagName !== 'VIDEO' || skip(v) || document.hidden) return;
    if (v.ended && !v.loop) return;
    if (onScreen(v)) show(v);
  }, true);
  document.addEventListener('playing', (e) => { if (e.target.tagName === 'VIDEO') { e.target._stuckSince = 0; hide(e.target); } }, true);

  setInterval(() => {
    if (document.hidden) return;
    document.querySelectorAll('video').forEach((v) => {
      if (skip(v)) { hide(v); return; }
      if (onScreen(v) && isStopped(v)) {
        const n = (stoppedTicks.get(v) || 0) + 1;
        stoppedTicks.set(v, n);
        if (n >= STOPPED_TICKS) show(v);
      } else {
        hide(v);
      }
    });
  }, CHECK_MS);
})();
