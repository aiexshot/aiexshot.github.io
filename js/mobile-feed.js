// Mobile (Android) video list - used by home2.html and collabs2.html.
// Like YouTube: only the video at the top of the screen plays, with sound; the others stay paused and show the PLAY bubble.
(() => {
  const feed = document.querySelector('.feed');
  if (!feed) return;

  // Collabs: a new random order on every visit (like the desktop page)
  if (feed.hasAttribute('data-shuffle')) {
    const cards = [...feed.children];
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    cards.forEach((c) => feed.appendChild(c));
  }

  // the Home / current-page button: back to the top
  const here = document.querySelector('.dock a[aria-current="page"]');
  if (here) here.addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });

  // description: 2 lines under the title; the three-dot button (or tapping the text) shows all of it
  document.querySelectorAll('.yt-more').forEach((b) => b.addEventListener('click', () => {
    const d = b.closest('.yt-card').querySelector('.yt-desc'); if (!d) return;
    const open = d.classList.toggle('is-open'); b.setAttribute('aria-expanded', String(open));
  }));
  document.querySelectorAll('.yt-desc').forEach((d) => d.addEventListener('click', (e) => { if (!e.target.closest('a')) d.classList.toggle('is-open'); }));

  const thumbs = [...document.querySelectorAll('.yt-thumb')];
  const isHls = (t) => (t.dataset.type || 'hls') === 'hls';
  const setRatio = (t, w, h) => { if (w > 0 && h > 0) t.style.aspectRatio = w + ' / ' + h; };

  // each video gets its own shape (from its thumbnail picture, or from the video itself)
  thumbs.forEach((t) => {
    const img = t.querySelector('img');
    if (!img) return;
    const ok = () => setRatio(t, img.naturalWidth, img.naturalHeight);
    if (img.complete && img.naturalWidth) ok(); else img.addEventListener('load', ok, { once: true });
  });

  // duration badge: read the length from the video's playlist (streamed videos)
  const fmt = (s) => { s = Math.round(s); const m = Math.floor(s / 60), h = Math.floor(m / 60);
    return (h ? h + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
  const durOf = async (url) => {
    const master = await (await fetch(url)).text();
    const line = master.split('\n').find((l) => l && !l.startsWith('#'));
    const media = line ? await (await fetch(new URL(line.trim(), url))).text() : master;
    return media.split('\n').reduce((tot, l) => tot + (l.startsWith('#EXTINF:') ? parseFloat(l.slice(8)) || 0 : 0), 0);
  };
  const badge = (t, d) => { const b = t.querySelector('.yt-dur'); if (b && d > 0) { b.textContent = fmt(d); b.hidden = false; } };

  let soundOK = false;        // browsers allow sound only after the visitor touched the page once
  let active = null;          // the thumb whose video is playing

  const mount = (t) => {
    if (t._player) return t._player;
    const img = t.querySelector('img');
    const v = document.createElement('video');
    v.className = 'video-js vjs-big-play-centered';
    v.loop = true; v.controls = true;
    v.setAttribute('playsinline', ''); v.setAttribute('loop', '');
    if (img) { v.poster = img.src; img.style.display = 'none'; }
    t.appendChild(v);
    const src = t.dataset.src;
    let p;
    if (window.videojs) {
      p = videojs(v, { controls: true, loop: true, preload: 'auto', fill: true, html5: { vhs: { overrideNative: true } } });
      p.src(isHls(t) ? { src, type: 'application/x-mpegURL' } : { src: src + '#t=0.1', type: 'video/mp4' });
      p.on('loadedmetadata', () => { if (!img) setRatio(t, p.videoWidth(), p.videoHeight()); });
      // 1080p is asked for; if a video has no 1080p version, play its best available quality instead
      p.on('error', () => {
        if (p._fallback || !/min_resolution=/.test(src)) return; p._fallback = true;
        const best = src.replace(/([?&])min_resolution=[^&]*&?/, '$1').replace(/[?&]$/, '');
        p.error(null); p.src({ src: best, type: 'application/x-mpegURL' }); if (t === active) start(t);
      });
    } else {
      v.src = isHls(t) ? src : src + '#t=0.1'; p = v;
      v.addEventListener('loadedmetadata', () => { if (!img) setRatio(t, v.videoWidth, v.videoHeight); });
    }
    t._player = p;
    // the visitor starts another video (PLAY bubble / controls): that one becomes the playing one
    if (p.on) p.on('play', () => claim(t)); else v.addEventListener('play', () => claim(t));
    return p;
  };
  // players far away from the screen are removed again, so a long list doesn't slow the phone down
  const unmount = (t) => {
    if (!t._player || t === active) return;
    try { if (t._player.dispose) t._player.dispose(); else t._player.remove(); } catch (e) {}
    t.querySelectorAll('.video-js, video').forEach((el) => el.remove());
    const img = t.querySelector('img'); if (img) img.style.display = '';
    t._player = null;
  };

  const setMuted = (p, m) => { if (typeof p.muted === 'function') p.muted(m); else p.muted = m; };
  const pause = (t) => { if (t && t._player) { try { t._player.pause(); } catch (e) {} } };
  // a video paused because it scrolled away from the top shows no PLAY bubble (play-overlay.js skips videos marked "swapping")
  const quiet = (t, on) => { const v = t && t.querySelector('video'); if (v) { if (on) v.dataset.swapping = '1'; else delete v.dataset.swapping; } };
  const claim = (t) => { quiet(t, false); thumbs.forEach((o) => { if (o !== t) pause(o); }); active = t; if (soundOK && t._player) setMuted(t._player, false); hint(); };
  const start = (t) => {
    const p = mount(t);
    setMuted(p, !soundOK);
    try {
      const r = p.play();
      if (r && r.catch) r.catch(() => { setMuted(p, true); soundOK = false; const r2 = p.play(); if (r2 && r2.catch) r2.catch(() => {}); hint(); });
    } catch (e) {}
    hint();
  };

  // "Tap for sound" pill on the playing video while the browser keeps it muted
  const pill = document.createElement('button');
  pill.type = 'button'; pill.className = 'sound-pill'; pill.textContent = '🔇  Tap for sound'; pill.hidden = true;
  function hint() {
    if (!active || soundOK) { pill.hidden = true; return; }
    if (pill.parentNode !== active) active.appendChild(pill);
    pill.hidden = false;
  }
  const unlock = () => {
    if (soundOK) return; soundOK = true; pill.hidden = true;
    if (active && active._player) { setMuted(active._player, false); const r = active._player.play(); if (r && r.catch) r.catch(() => {}); }
  };
  ['pointerdown', 'touchend', 'keydown'].forEach((ev) => addEventListener(ev, unlock, { capture: true, passive: true }));

  // which video plays: the first one until about a third of it is hidden under the top bar, the others already at ~8%;
  // after that, the one nearest the middle of the screen plays instead
  const pick = () => {
    const topBar = document.querySelector('.top').getBoundingClientRect().bottom;
    const vis = thumbs.map((t) => [t, t.getBoundingClientRect()]).filter(([, r]) => r.bottom > topBar + 20 && r.top < innerHeight - 20);
    if (!vis.length) return null;
    const [first, fr] = vis[0];
    if (feed.hasAttribute('data-sequential-playback')) {
      const hasScrolledPastThreshold = fr.top < topBar - fr.height * 0.35;
      return (hasScrolledPastThreshold && vis[1]?.[0]) || first;
    }
    const limit = first === thumbs[0] ? 0.35 : 0.08;
    if (fr.top >= topBar - fr.height * limit) return first;
    const mid = (topBar + innerHeight) / 2;
    let best = null, bd = Infinity;
    vis.forEach(([t, r]) => { if (t === first) return; const d = Math.abs((r.top + r.bottom) / 2 - mid); if (d < bd) { bd = d; best = t; } });
    return best || first;
  };
  let queued = false;
  const update = () => {
    queued = false;
    const t = pick();
    if (t === active) return;
    if (active) { quiet(active, true); pause(active); }
    active = t;
    if (t) { quiet(t, false); start(t); } else hint();
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);

  if ('IntersectionObserver' in window) {
    // near the screen: load the player (so the PLAY bubble and the video are ready) and read the duration once
    const near = new IntersectionObserver((ents) => ents.forEach((en) => {
      const t = en.target;
      if (en.isIntersecting) {
        mount(t);
        if (!t._dur && isHls(t)) { t._dur = 1; durOf(t.dataset.src).then((d) => badge(t, d)).catch(() => {}); }
      } else unmount(t);
    }), { rootMargin: '400px 0px' });
    thumbs.forEach((t) => near.observe(t));
  } else thumbs.forEach(mount);
  update();
})();
