'use strict';

(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.has('customize') || window.location.hash === '#customize') {
    window.location.replace('customize/index.html');
    return;
  }

  const $ = (id) => document.getElementById(id);

  function decodeShareHash(hash) {
    if (!hash || !hash.startsWith('#share=')) return null;
    try {
      const b64 = hash.slice(7).replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return null;
    }
  }

  async function fetchSupabaseConfig(siteId, sb) {
    const baseUrl = String(sb?.url || '').replace(/\/+$/, '');
    const anonKey = String(sb?.anonKey || '').trim();
    const table = sb?.table || 'birthday_sites';
    if (!baseUrl || !anonKey) {
      throw new Error('Supabase is not configured yet in config.js.');
    }
    const headers = { apikey: anonKey };
    if (anonKey.startsWith('eyJ')) headers.Authorization = `Bearer ${anonKey}`;
    const res = await fetch(
      `${baseUrl}/rest/v1/${encodeURIComponent(table)}?id=eq.${encodeURIComponent(siteId)}&select=config`,
      { headers }
    );
    if (!res.ok) throw new Error(`Could not load site (${res.status}).`);
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length || !rows[0].config) {
      throw new Error('This birthday link was not found.');
    }
    return rows[0].config;
  }

  async function bootstrap() {
    const baseConfig = window.CONFIG || {};
    let overrideConfig = null;
    const siteId = params.get('id');

    if (siteId) {
      const loader = $('route-loader');
      if (loader) loader.hidden = false;
      try {
        overrideConfig = await fetchSupabaseConfig(siteId, baseConfig.supabase);
        if (loader) loader.hidden = true;
      } catch (err) {
        if ($('route-status')) $('route-status').textContent = err.message || 'Could not load this birthday link.';
        if ($('route-cta')) $('route-cta').hidden = false;
        return;
      }
    } else if (window.location.hash.startsWith('#share=')) {
      overrideConfig = decodeShareHash(window.location.hash);
    } else if (params.has('draft') || params.has('previewFrame')) {
      try {
        const raw = localStorage.getItem('bday_customizer_draft');
        if (raw) overrideConfig = JSON.parse(raw);
      } catch {}
    }

    const c = Object.assign({}, baseConfig, overrideConfig || {}, { supabase: baseConfig.supabase });
    initApp(c);
  }

  function initApp(c) {
  const make = (tag, cls, txt) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (txt !== undefined) el.textContent = txt;
    return el;
  };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const reduced = false;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // -----------------------------
  // 1. Date & Config Population
  // -----------------------------
  const bday = new Date(c.birthday);
  const validDate = !Number.isNaN(+bday);
  const tz = 'Asia/Kolkata';

  const fullDateUpper = validDate
    ? bday.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: tz }).toUpperCase()
    : 'YOUR SPECIAL DAY';
  const shortMonthDay = validDate
    ? bday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: tz }).toUpperCase()
    : 'TODAY';
  const longMonthDayLower = validDate
    ? bday.toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: tz }).toLowerCase()
    : 'special day';
  const yearNum = validDate ? Number(bday.toLocaleDateString('en-US', { year: 'numeric', timeZone: tz })) : new Date().getFullYear();

  const toRoman = (n) => {
    const map = [
      [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
      [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
      [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ];
    let v = Math.max(1, Math.floor(n));
    let out = '';
    for (const [val, sym] of map) {
      while (v >= val) { out += sym; v -= val; }
    }
    return out;
  };

  const romanDate = validDate
    ? (() => {
        const parts = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: tz }).formatToParts(bday);
        const d = Number(parts.find((p) => p.type === 'day')?.value || 1);
        const m = Number(parts.find((p) => p.type === 'month')?.value || 1);
        const y = Number(parts.find((p) => p.type === 'year')?.value || yearNum);
        return `${toRoman(d)} . ${toRoman(m)} . ${toRoman(y)}`;
      })()
    : 'SPECIAL DAY';

  document.title = `Happy Birthday, ${c.name || 'Friend'}!`;
  document.querySelectorAll('[data-name]').forEach((el) => { el.textContent = c.name || ''; });
  $('hero-tag-date').textContent = longMonthDayLower;
  $('date').textContent = shortMonthDay;
  $('ribbon-date').textContent = shortMonthDay;
  $('letter-kicker').textContent = `A NOTE FROM MY HEART`;
  $('roman-date').textContent = romanDate;
  $('roman-date-end').textContent = romanDate;
  $('final-date').textContent = fullDateUpper;
  $('footer-sender').textContent = (c.sender || 'LOVE').toUpperCase();
  ['intro', 'sender', 'hint'].forEach((id) => {
    if ($(id) && c[id] !== undefined) $(id).textContent = c[id];
  });
  if ($('hero-kicker') && c.heroKicker) $('hero-kicker').textContent = c.heroKicker;
  if ($('hero-tag-right') && c.heroTagRight) $('hero-tag-right').textContent = c.heroTagRight;
  if ($('hero-side-note') && c.heroRightNote) $('hero-side-note').textContent = c.heroRightNote;
  if ($('ribbon-subtitle') && c.ribbonSubtitle) $('ribbon-subtitle').textContent = c.ribbonSubtitle;
  if ($('universe-title') && c.universeTitle) $('universe-title').textContent = c.universeTitle;
  if ($('universe-subtitle') && c.universeSubtitle) $('universe-subtitle').textContent = c.universeSubtitle;

  if ($('hero-left-line') && Array.isArray(c.heroLeftLines)) {
    $('hero-left-line').replaceChildren();
    c.heroLeftLines.forEach((line, idx) => {
      if (idx > 0) $('hero-left-line').append(document.createElement('br'));
      $('hero-left-line').append(document.createTextNode(line));
    });
  }
  if ($('hero-right-line') && Array.isArray(c.heroRightLines)) {
    $('hero-right-line').replaceChildren();
    c.heroRightLines.forEach((line, idx) => {
      if (idx > 0) $('hero-right-line').append(document.createElement('br'));
      $('hero-right-line').append(document.createTextNode(line));
    });
  }
  if ($('hero-left-words') && Array.isArray(c.heroLeftWords)) {
    $('hero-left-words').replaceChildren(...c.heroLeftWords.map((word) => {
      const li = make('li');
      li.append(make('i', 'hero__dot'), make('span', '', word));
      return li;
    }));
  }
  if ($('footer-heading') && (c.footerLead || c.footerHighlight)) {
    $('footer-heading').replaceChildren(
      document.createTextNode(c.footerLead || 'You are my favorite'),
      document.createElement('br'),
      make('i', '', c.footerHighlight || 'adventure.')
    );
  }
  if ($('closing')) {
    const rawClosing = (c.closing || 'With all my love').trim();
    $('closing').textContent = /\balways\.?$/i.test(rawClosing)
      ? rawClosing.replace(/[\s,]*always\.?$/i, '').trim() + ','
      : rawClosing;
  }

  // -----------------------------
  // 2. Photos & Editorial Sections
  // -----------------------------
  const photos = Array.isArray(c.photos) && c.photos.length ? c.photos : [];
  const photo = (i) => photos[((i % photos.length) + photos.length) % photos.length];
  const makeImg = (src, alt = 'A memory') => {
    const im = make('img');
    im.src = src;
    im.alt = alt;
    im.draggable = false;
    return im;
  };

  const heroPhotoEl = $('hero-photo');
  const heroSrc = c.heroPhoto || 'assets/hero-character.jpg';
  const usesMascotEyes = /hero-character/i.test(heroSrc);
  if (heroPhotoEl) {
    heroPhotoEl.src = heroSrc;
    document.querySelectorAll('.hero-eye').forEach((eye) => { eye.hidden = !usesMascotEyes; });
    heroPhotoEl.onerror = () => {
      if (photos.length && heroPhotoEl.getAttribute('src') !== photo(0)) {
        heroPhotoEl.src = photo(0);
      } else {
        heroPhotoEl.hidden = true;
      }
      document.querySelectorAll('.hero-eye').forEach((eye) => { eye.hidden = true; });
    };
  }
  if (c.letterPhoto) {
    $('letter-photo').src = c.letterPhoto;
  } else if (photos.length) {
    $('letter-photo').src = photo(photos.length - 1);
  } else {
    $('letter-photo').hidden = true;
  }

  // Seven Things / Memories (7th item styled as featured dark architectural card)
  const memories = Array.isArray(c.memories) ? c.memories : [];
  $('letter-count').textContent = String(memories.length).padStart(2, '0');
  memories.forEach(([title, body], i) => {
    const isLast = i === memories.length - 1;
    const art = make('article', isLast ? 'memory memory--featured' : 'memory');
    const num = make('span', 'memory__num', String(i + 1).padStart(2, '0'));
    const content = make('div');
    content.append(make('h3', '', title), make('p', '', body));
    art.append(num, content);
    $('memories').append(art);
  });

  // Curved Loop-de-Loop Ribbon (24 frames)
  const RIBBON_COUNT = 24;
  const film = $('film');
  if (photos.length) {
    for (let i = 0; i < RIBBON_COUNT; i++) {
      const frame = make('div', 'film-frame');
      const card = make('div', 'film-card');
      card.append(makeImg(photo(i), ''));
      frame.append(card);
      film.append(frame);
    }
  }

  // 4-Column Staggered Parallax Masonry Gallery (16 frames)
  const galleryRoot = $('gallery');
  const galleryOrder = photos.length
    ? Array.from({ length: Math.max(16, photos.length) }, (_, i) => i % photos.length)
    : [];
  const cols = Array.from({ length: 4 }, () => make('div', 'gallery-col'));
  cols.forEach((col) => galleryRoot.append(col));

  galleryOrder.forEach((photoIndex, idx) => {
    const btn = make('button', idx % 5 === 2 ? 'gallery-item is-square' : 'gallery-item');
    btn.type = 'button';
    btn.setAttribute('aria-label', `View photo ${idx + 1}`);
    const im = makeImg(photo(photoIndex), `Memory ${idx + 1}`);
    im.loading = 'lazy';
    btn.append(im);
    btn.onclick = () => openPhoto(photoIndex);
    cols[idx % 4].append(btn);
  });

  // Moments with You (10 Expanding Panels with synced quote transition)
  const panels = $('panels');
  const chapters = Array.isArray(c.chapters) ? c.chapters : [];
  const chapterQuoteEl = $('chapter-quote');
  const chapterMetaEl = $('chapter-meta');
  const fallbackPullQuotes = [
    '“Some beginnings look ordinary until you realize they changed everything.”',
    '“Every small detour with you turned into my favorite memory.”',
    '“Time slows down whenever it is just the two of us talking.”',
    '“Even the quietest moments with you carry their own music.”',
    '“Watching you smile makes every season feel like spring.”',
    '“Happiness feels effortless when you are right beside me.”',
    '“The sun took its time going down that evening, as if it didn’t want to stop looking at you either.”',
    '“Unfiltered laughter is still the sound I love most in the world.”',
    '“No matter where we go, being with you is always the destination.”',
    '“Here is to every quiet perfection still waiting ahead of us.”'
  ];
  let activeChapterIdx = -1;

  function activatePanel(idx) {
    if (idx === activeChapterIdx) return;
    activeChapterIdx = idx;
    [...panels.children].forEach((panel, k) => {
      const isActive = k === idx;
      panel.classList.toggle('active', isActive);
      panel.setAttribute('aria-pressed', String(isActive));
    });
    if (chapterMetaEl) {
      chapterMetaEl.textContent = `${String(idx + 1).padStart(2, '0')} · ${(chapters[idx] || '').toUpperCase()}`;
    }
    if (chapterQuoteEl) {
      const nextQuote = (Array.isArray(c.chapterQuotes) && c.chapterQuotes[idx])
        || fallbackPullQuotes[idx % fallbackPullQuotes.length];
      chapterQuoteEl.classList.add('is-switching');
      setTimeout(() => {
        chapterQuoteEl.textContent = nextQuote;
        chapterQuoteEl.classList.remove('is-switching');
      }, 170);
    }
  }

  if (photos.length) {
    chapters.forEach((label, i) => {
      const btn = make('button', 'panel');
      btn.type = 'button';
      btn.setAttribute('aria-label', label);
      const scrim = make('div', 'panel__scrim');
      const meta = make('div', 'panel__meta');
      meta.append(
        make('small', '', `MOMENT ${String(i + 1).padStart(2, '0')}`),
        make('h3', '', label)
      );
      btn.append(makeImg(photo(i), label), scrim, meta);
      btn.onpointerenter = (e) => { if (e.pointerType === 'mouse') activatePanel(i); };
      btn.onclick = () => activatePanel(i);
      btn.onfocus = () => activatePanel(i);
      panels.append(btn);
    });
    activatePanel(Math.min(6, chapters.length - 1));
  }

  // Dual Opposite-Direction Quote Marquee
  const rawQuotes = Array.isArray(c.quotes) ? c.quotes : [];
  const parsedQuotes = rawQuotes.map((item) => {
    if (Array.isArray(item)) return [item[0], item[1] || 'ALWAYS CLOSE'];
    return [String(item), 'ALWAYS CLOSE'];
  });
  const half = Math.max(1, Math.ceil(parsedQuotes.length / 2));
  const row1Items = parsedQuotes.slice(0, half);
  const row2Items = parsedQuotes.slice(half).length ? parsedQuotes.slice(half) : parsedQuotes;

  function fillMarquee(container, items) {
    const repeated = [...items, ...items, ...items, ...items];
    repeated.forEach(([text, author], idx) => {
      const card = make('article', 'quote');
      if (idx >= items.length) card.setAttribute('aria-hidden', 'true');
      const auth = make('div', 'quote__author');
      auth.append(make('i'), make('span', '', author));
      card.append(make('b', '', '“'), make('p', '', text), auth);
      container.append(card);
    });
  }
  if (parsedQuotes.length) {
    fillMarquee($('quotes-row-1'), row1Items);
    fillMarquee($('quotes-row-2'), row2Items);
  }

  // Wishes
  const wishIcons = [
    '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>',
    '<path d="M14.5 4.5a7.5 7.5 0 1 0 5 13A6.5 6.5 0 0 1 14.5 4.5Z"/>',
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>'
  ];
  (c.wishes || []).forEach(([title, body], i) => {
    const art = make('article', 'wish');
    const label = make('div', 'wish__label');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'wish__icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = wishIcons[i % wishIcons.length];
    label.append(svg, make('small', '', title));
    art.append(label, make('p', '', `“${body}”`));
    $('wishes').append(art);
    if ($('wishes-dots')) $('wishes-dots').append(make('i', i === 0 ? 'is-active' : ''));
  });

  // -----------------------------
  // 3. Lightbox
  // -----------------------------
  let currentPhoto = 0;
  const dialog = $('lightbox');
  function openPhoto(i) {
    if (!photos.length) return;
    currentPhoto = ((i % photos.length) + photos.length) % photos.length;
    $('large-photo').src = photo(currentPhoto);
    $('lightbox-counter').textContent = `${String(currentPhoto + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
    if (!dialog.open) dialog.showModal();
  }
  $('close').onclick = () => dialog.close();
  $('prev').onclick = () => openPhoto(currentPhoto - 1);
  $('next').onclick = () => openPhoto(currentPhoto + 1);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') openPhoto(currentPhoto - 1);
    if (e.key === 'ArrowRight') openPhoto(currentPhoto + 1);
  });

  // -----------------------------
  // 4. Audio Control
  // -----------------------------
  const audio = $('audio');
  const musicBtn = $('music');
  const musicLabel = musicBtn.querySelector('.music-label');

  async function resolveIdbMusic() {
    return new Promise((resolve) => {
      if (!window.indexedDB) return resolve(null);
      const req = indexedDB.open('bday_studio_db', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('media')) req.result.createObjectStore('media');
      };
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction('media', 'readonly');
          const getReq = tx.objectStore('media').get('music');
          getReq.onsuccess = () => resolve(getReq.result || null);
          getReq.onerror = () => resolve(null);
        } catch { resolve(null); }
      };
      req.onerror = () => resolve(null);
    });
  }

  const audioReady = (async () => {
    if (c.music === '__IDB_MUSIC__') {
      const stored = await resolveIdbMusic();
      if (stored) audio.src = stored;
    } else if (c.music) {
      audio.src = c.music;
    }
  })();

  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'bday-music' && typeof e.data.music === 'string') {
      const wasPlaying = !audio.paused;
      audio.src = e.data.music;
      if (wasPlaying) audio.play().catch(() => {});
    }
  });

  async function playAudioSafe() {
    await audioReady;
    if (!audio.getAttribute('src')) return;
    try {
      await audio.play();
    } catch {
      musicLabel.textContent = 'Add music file';
    }
  }

  musicBtn.onclick = async () => {
    await audioReady;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    await playAudioSafe();
  };
  audio.onplay = () => {
    musicBtn.classList.add('is-playing');
    musicLabel.textContent = 'Sound on';
    musicBtn.setAttribute('aria-label', 'Pause music');
  };
  audio.onpause = () => {
    musicBtn.classList.remove('is-playing');
    musicLabel.textContent = 'Sound off';
    musicBtn.setAttribute('aria-label', 'Play music');
  };

  // -----------------------------
  // 5. Confetti Engine (Canvas)
  // -----------------------------
  const confettiCanvas = $('hero-confetti');
  const cCtx = confettiCanvas.getContext('2d');
  const particles = [];
  let confettiDirty = false;
  const palette = ['#c9a87c', '#f5f0e8', '#ffffff', '#8a5e12'];

  function resizeConfetti() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = confettiCanvas.getBoundingClientRect();
    confettiCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    confettiCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burstConfetti(originX, originY, count = 42, spread = Math.PI * 2, baseAngle = -Math.PI / 2) {
    if (reduced || !cCtx) return;
    resizeConfetti();
    const w = confettiCanvas.clientWidth;
    const h = confettiCanvas.clientHeight;
    const ox = originX * w;
    const oy = originY * h;
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const speed = 4 + Math.random() * 10;
      particles.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        w: 4 + Math.random() * 6,
        h: 6 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.22,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.008 + Math.random() * 0.008
      });
    }
  }

  function stepConfetti() {
    if (!cCtx) return;
    if (!particles.length) {
      if (confettiDirty) {
        cCtx.clearRect(0, 0, confettiCanvas.clientWidth, confettiCanvas.clientHeight);
        confettiDirty = false;
      }
      return;
    }
    confettiDirty = true;
    const w = confettiCanvas.clientWidth;
    const h = confettiCanvas.clientHeight;
    cCtx.clearRect(0, 0, w, h);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.22;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= p.decay;
      if (p.life <= 0 || p.y > h + 40) {
        particles.splice(i, 1);
        continue;
      }
      cCtx.save();
      cCtx.globalAlpha = clamp(p.life, 0, 1);
      cCtx.translate(p.x, p.y);
      cCtx.rotate(p.rot);
      cCtx.fillStyle = p.color;
      cCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cCtx.restore();
    }
  }

  // -----------------------------
  // 6. Masked Text Splitting Helper
  // -----------------------------
  function splitLinesForMask(el) {
    if (!el || el.dataset.split === '1') return [];
    el.dataset.split = '1';
    const rawHtml = el.innerHTML;
    const segments = rawHtml.split(/<br\s*\/?>/i);
    el.innerHTML = '';
    const inners = [];
    segments.forEach((seg) => {
      const clip = make('span', 'line-clip');
      const inner = make('span', 'line-inner');
      inner.innerHTML = seg.trim();
      clip.append(inner);
      el.append(clip);
      inners.push(inner);
    });
    return inners;
  }

  // -----------------------------
  // 7. Curved Ribbon Engine (Exact Reference Trajectory)
  // -----------------------------
  const ribbonEl = $('ribbon');
  const ribbonWorld = $('ribbon-world');
  const ribbonPath = $('ribbon-path');
  const ribbonFrames = [...film.children];
  const LOGICAL_W = 996;
  const LOGICAL_H = 330;

  let pathLength = 0;
  let ribbonAutoOffset = 0;
  let ribbonScrollOffset = 0;
  let ribbonDragOffset = 0;
  let ribbonDragVelocity = 0;
  let isDraggingRibbon = false;
  let lastPointerX = 0;
  let stageScale = 1;

  function layoutRibbon() {
    const w = window.innerWidth;
    const h = ribbonEl.clientHeight || window.innerHeight;
    const targetW = Math.max(w, 980);
    stageScale = targetW / LOGICAL_W;
    const scaledH = LOGICAL_H * stageScale;
    const offsetY = w <= 720
      ? Math.max(190, (h - scaledH) * 0.68)
      : Math.max(24, (h - scaledH) * 0.5);
    const offsetX = -(targetW / 2);
    ribbonWorld.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${stageScale})`;
    pathLength = ribbonPath.getTotalLength();
  }

  ribbonWorld.addEventListener('pointerdown', (e) => {
    isDraggingRibbon = true;
    lastPointerX = e.clientX;
    ribbonDragVelocity = 0;
    ribbonWorld.classList.add('is-dragging');
    ribbonWorld.setPointerCapture(e.pointerId);
  });

  ribbonWorld.addEventListener('pointermove', (e) => {
    if (!isDraggingRibbon) return;
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    const delta = dx / Math.max(600, window.innerWidth * 1.4);
    ribbonDragOffset += delta;
    ribbonDragVelocity = delta;
  });

  const endDrag = () => {
    isDraggingRibbon = false;
    ribbonWorld.classList.remove('is-dragging');
  };
  ribbonWorld.addEventListener('pointerup', endDrag);
  ribbonWorld.addEventListener('pointercancel', endDrag);

  function renderRibbon(dtSeconds) {
    if (!pathLength || !ribbonFrames.length) return;
    if (!reduced) {
      ribbonAutoOffset += dtSeconds * 0.024;
      if (!isDraggingRibbon) {
        ribbonDragOffset += ribbonDragVelocity;
        ribbonDragVelocity *= 0.93;
      }
    }
    const baseOffset = ribbonAutoOffset + ribbonScrollOffset + ribbonDragOffset;
    const count = ribbonFrames.length;

    for (let i = 0; i < count; i++) {
      const el = ribbonFrames[i];
      const u = (((i / count + baseOffset) % 1) + 1) % 1;
      const dist = u * pathLength;
      const pt = ribbonPath.getPointAtLength(dist);
      const p1 = ribbonPath.getPointAtLength(Math.max(0, dist - 1.5));
      const p2 = ribbonPath.getPointAtLength(Math.min(pathLength, dist + 1.5));
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * (180 / Math.PI);
      const x = pt.x - 28;
      const y = pt.y - 34;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${angle.toFixed(2)}deg)`;
      el.style.zIndex = String(Math.round(1 + (u * 8)));
    }
  }

  // -----------------------------
  // 8. Procedural Canvas Renderers (Crowd, Silk Waves, Horizon)
  // -----------------------------
  const crowdCanvas = $('crowd-canvas');
  const crowdCtx = crowdCanvas.getContext('2d');
  const silkCanvas = $('silk-waves');
  const silkCtx = silkCanvas.getContext('2d');
  const horizonCanvas = $('horizon-canvas');
  const horizonCtx = horizonCanvas.getContext('2d');

  // Pre-build organic non-repeating crowd silhouettes across 3 depth rows
  const crowdFigures = Array.from({ length: 64 }, (_, i) => {
    const hash1 = Math.abs(Math.sin(i * 127.1 + 31.7) * 43758.5453) % 1;
    const hash2 = Math.abs(Math.sin(i * 269.5 + 183.3) * 43758.5453) % 1;
    return {
      x: (i + 0.2 + hash1 * 0.6) / 64,
      row: i % 3,
      heightScale: 0.65 + hash2 * 0.35,
      shoulderScale: 0.85 + hash1 * 0.3,
      phase: i * 0.85
    };
  });

  const stars = Array.from({ length: 95 }, (_, i) => ({
    x: ((i * 73.1) % 100) / 100,
    y: ((i * 41.7) % 72) / 100,
    r: 0.5 + (i % 3) * 0.55,
    phase: i * 1.13
  }));

  function syncCanvasSize(canvas, ctx, scale = 1) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * scale));
    const h = Math.max(1, Math.round(rect.height * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h, rect };
  }

  function renderCrowd(t) {
    if (!crowdCtx) return;
    const rect = crowdCanvas.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const { w, h } = syncCanvasSize(crowdCanvas, crowdCtx, 1);
    crowdCtx.clearRect(0, 0, w, h);

    // Subtle atmospheric horizon blend into crowd
    const fadeTop = crowdCtx.createLinearGradient(0, 0, 0, h * 0.32);
    fadeTop.addColorStop(0, '#f5f0e8');
    fadeTop.addColorStop(1, 'rgba(245, 240, 232, 0)');

    // Three depth layers of organic human silhouettes (busts/shoulders, never spiky poles)
    const layerSpecs = [
      { color: 'rgba(54, 50, 45, 0.26)', depthOffset: 0.56, scale: 0.76 },
      { color: 'rgba(36, 33, 30, 0.54)', depthOffset: 0.44, scale: 0.9 },
      { color: 'rgba(20, 18, 17, 0.92)', depthOffset: 0.32, scale: 1.05 }
    ];

    const baseHead = clamp(w * 0.013, 6.5, 13.5);

    for (let layer = 0; layer < 3; layer++) {
      const spec = layerSpecs[layer];
      crowdCtx.fillStyle = spec.color;
      for (const f of crowdFigures) {
        if (f.row !== layer) continue;
        const sway = reduced ? 0 : Math.sin(t * 0.001 + f.phase) * 1.4;
        const cx = f.x * w + sway;
        const headR = baseHead * spec.scale;
        const shoulderW = headR * 2.85 * f.shoulderScale;
        const topY = h * (spec.depthOffset + (1 - f.heightScale) * 0.16);
        const shoulderY = topY + headR * 2.35;
        const isHeroCenter = layer === 2 && Math.abs(f.x - 0.5) < 0.022;

        if (isHeroCenter) {
          crowdCtx.save();
          crowdCtx.fillStyle = '#8a5e12';
        }

        // Head
        crowdCtx.beginPath();
        crowdCtx.arc(cx, topY + headR, headR, 0, Math.PI * 2);
        crowdCtx.fill();

        // Rounded shoulders & torso down to base edge
        crowdCtx.beginPath();
        crowdCtx.moveTo(cx - shoulderW * 0.95, h);
        crowdCtx.lineTo(cx - shoulderW * 0.85, shoulderY + headR * 1.4);
        crowdCtx.quadraticCurveTo(cx - shoulderW * 0.75, shoulderY - headR * 0.15, cx, shoulderY - headR * 0.2);
        crowdCtx.quadraticCurveTo(cx + shoulderW * 0.75, shoulderY - headR * 0.15, cx + shoulderW * 0.85, shoulderY + headR * 1.4);
        crowdCtx.lineTo(cx + shoulderW * 0.95, h);
        crowdCtx.closePath();
        crowdCtx.fill();

        if (isHeroCenter) crowdCtx.restore();
      }
    }

    crowdCtx.fillStyle = fadeTop;
    crowdCtx.fillRect(0, 0, w, h * 0.32);
  }

  let silkProgress = 0;

  function renderSilkWaves(t) {
    if (!silkCtx) return;
    const parentRect = $('wishes-section').getBoundingClientRect();
    if (parentRect.bottom < -120 || parentRect.top > window.innerHeight + 120) return;
    const { w, h } = syncCanvasSize(silkCanvas, silkCtx, 0.75);
    silkCtx.clearRect(0, 0, w, h);

    // Warm atmospheric ambient bloom shifting smoothly with scroll progress
    const glowY = h * (0.38 + silkProgress * 0.28);
    const ambient = silkCtx.createRadialGradient(w * 0.5, glowY, 20, w * 0.5, glowY, Math.max(w, h) * 0.65);
    ambient.addColorStop(0, 'rgba(201, 168, 124, 0.14)');
    ambient.addColorStop(0.5, 'rgba(138, 94, 18, 0.05)');
    ambient.addColorStop(1, 'rgba(5, 5, 5, 0)');
    silkCtx.fillStyle = ambient;
    silkCtx.fillRect(0, 0, w, h);

    // Additive luminous golden-silk filaments across 3 depth ribbons
    silkCtx.save();
    silkCtx.globalCompositeOperation = 'lighter';
    const time = reduced ? 0 : t * 0.00038;
    const scrollPhase = silkProgress * 2.6;

    const ribbons = [
      { base: 0.24, amp: 0.11, count: 22, alpha: 0.024, tilt: -0.08, freq: 3.4 },
      { base: 0.52, amp: 0.14, count: 28, alpha: 0.032, tilt: 0.06, freq: 4.2 },
      { base: 0.78, amp: 0.09, count: 20, alpha: 0.022, tilt: -0.05, freq: 3.8 }
    ];

    for (let r = 0; r < ribbons.length; r++) {
      const rb = ribbons[r];
      for (let j = 0; j < rb.count; j++) {
        const normJ = j / rb.count;
        const envelopeAlpha = rb.alpha * Math.sin(normJ * Math.PI);
        const isCore = j === Math.floor(rb.count * 0.5);
        silkCtx.beginPath();
        silkCtx.strokeStyle = isCore
          ? 'rgba(245, 224, 186, 0.14)'
          : `rgba(201, 168, 124, ${(0.012 + envelopeAlpha).toFixed(4)})`;
        silkCtx.lineWidth = isCore ? 1.15 : 0.75;

        for (let x = 0; x <= w; x += 8) {
          const nx = x / w;
          const wave1 = Math.sin(nx * rb.freq + j * 0.055 + time + scrollPhase * (0.6 + r * 0.25)) * (h * rb.amp);
          const wave2 = Math.cos(nx * (rb.freq * 1.9) - j * 0.04 - time * 0.75 + r) * (h * 0.032);
          const envelope = Math.sin(nx * Math.PI * 0.92 + 0.12);
          const y = h * (rb.base + (nx - 0.5) * rb.tilt) + (wave1 + wave2) * (0.45 + 0.55 * envelope);
          if (x === 0) silkCtx.moveTo(x, y);
          else silkCtx.lineTo(x, y);
        }
        silkCtx.stroke();
      }
    }
    silkCtx.restore();
  }

  function renderHorizon(t) {
    if (!horizonCtx) return;
    const rect = horizonCanvas.getBoundingClientRect();
    if (rect.bottom < -100 || rect.top > window.innerHeight + 100) return;
    const { w, h } = syncCanvasSize(horizonCanvas, horizonCtx, 0.85);
    horizonCtx.clearRect(0, 0, w, h);

    // Deep atmospheric sky
    const sky = horizonCtx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050505');
    sky.addColorStop(0.45, '#0a101b');
    sky.addColorStop(0.62, '#221810');
    sky.addColorStop(0.72, '#050505');
    horizonCtx.fillStyle = sky;
    horizonCtx.fillRect(0, 0, w, h);

    // Subtle drifting stars in upper cosmos
    for (const s of stars) {
      const twinkle = reduced ? 0.22 : 0.1 + 0.22 * Math.sin(t * 0.0012 + s.phase);
      horizonCtx.fillStyle = `rgba(245, 240, 232, ${clamp(twinkle, 0.06, 0.34)})`;
      horizonCtx.beginPath();
      horizonCtx.arc(s.x * w, s.y * h * 0.7, s.r * 0.85, 0, Math.PI * 2);
      horizonCtx.fill();
    }

    // Glowing curved planetary rim directly beneath "adventure." (~58% height)
    const r = Math.max(w * 1.55, h * 2.2);
    const cx = w * 0.5;
    const cy = h * 0.58 + r;

    const rimGlow = horizonCtx.createRadialGradient(cx, cy, r - 40, cx, cy, r + 110);
    rimGlow.addColorStop(0, 'rgba(5, 5, 5, 0.99)');
    rimGlow.addColorStop(0.42, 'rgba(224, 188, 132, 0.62)');
    rimGlow.addColorStop(0.62, 'rgba(92, 130, 178, 0.24)');
    rimGlow.addColorStop(1, 'rgba(5, 5, 5, 0)');

    horizonCtx.fillStyle = rimGlow;
    horizonCtx.fillRect(0, 0, w, h);

    // Additive solar crest bloom
    horizonCtx.save();
    horizonCtx.globalCompositeOperation = 'lighter';
    const solar = horizonCtx.createRadialGradient(cx, h * 0.58, 2, cx, h * 0.58, w * 0.28);
    solar.addColorStop(0, 'rgba(245, 224, 186, 0.26)');
    solar.addColorStop(1, 'rgba(201, 168, 124, 0)');
    horizonCtx.fillStyle = solar;
    horizonCtx.fillRect(0, h * 0.3, w, h * 0.5);
    horizonCtx.restore();

    horizonCtx.beginPath();
    horizonCtx.arc(cx, cy, r, Math.PI * 1.25, Math.PI * 1.75);
    horizonCtx.strokeStyle = 'rgba(245, 224, 186, 0.65)';
    horizonCtx.lineWidth = 1.6;
    horizonCtx.stroke();

    horizonCtx.beginPath();
    horizonCtx.arc(cx, cy, r, 0, Math.PI * 2);
    horizonCtx.fillStyle = '#050505';
    horizonCtx.fill();
  }

  // -----------------------------
  // 9. Animations (Lenis + GSAP + ScrollTrigger)
  // -----------------------------
  let lenis = null;
  let experienceStarted = false;
  let lastFrameMs = 0;

  let eyeTargetX = 0;
  let eyeTargetY = 0;
  let eyeCurX = 0;
  let eyeCurY = 0;
  let nextBlinkAt = 2400;
  let blinkScale = 1;

  function layoutHeroCharacter() {
    const hero = $('hero');
    const charEl = $('hero-character');
    if (!hero || !charEl) return;
    const vw = hero.clientWidth || window.innerWidth;
    const vh = hero.clientHeight || window.innerHeight;
    const isPortrait = vw < vh;
    const scale = isPortrait
      ? Math.max(vw / 640, vh / 860)
      : Math.max(vw / 1376, vh / 768) * 1.03;
    charEl.style.transform = `translate3d(-50%, -44%, 0) scale(${scale.toFixed(4)})`;
  }

  function stepHeroEyes(ms) {
    const hero = $('hero');
    if (!hero || hero.getBoundingClientRect().bottom < 0) return;
    const leftEye = document.querySelector('.hero-eye--left');
    const rightEye = document.querySelector('.hero-eye--right');
    const pLeft = $('pupil-left');
    const pRight = $('pupil-right');
    if (!leftEye || !rightEye || !pLeft || !pRight) return;

    eyeCurX += (eyeTargetX - eyeCurX) * 0.14;
    eyeCurY += (eyeTargetY - eyeCurY) * 0.14;

    if (ms > nextBlinkAt) {
      const elapsed = ms - nextBlinkAt;
      if (elapsed < 150) {
        blinkScale = Math.max(0.08, 1 - (elapsed / 75 <= 1 ? elapsed / 75 : (150 - elapsed) / 75));
      } else {
        blinkScale = 1;
        nextBlinkAt = ms + 3200 + Math.random() * 2600;
      }
    }

    const rLeft = leftEye.getBoundingClientRect();
    const rRight = rightEye.getBoundingClientRect();
    const computeOffset = (rect) => {
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = eyeCurX - cx;
      const dy = eyeCurY - cy;
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(1, Math.hypot(dx, dy) / 220);
      const maxX = rect.width * 0.17 * dist;
      const maxY = rect.height * 0.17 * dist;
      return {
        x: Math.cos(angle) * maxX,
        y: Math.sin(angle) * maxY,
        deg: angle * (180 / Math.PI)
      };
    };

    if (rLeft.width > 0 && rRight.width > 0) {
      const oL = computeOffset(rLeft);
      const oR = computeOffset(rRight);
      pLeft.style.transform = `translate3d(${oL.x.toFixed(2)}px, ${oL.y.toFixed(2)}px, 0) rotate(${oL.deg.toFixed(1)}deg) scaleY(${blinkScale.toFixed(3)})`;
      pRight.style.transform = `translate3d(${oR.x.toFixed(2)}px, ${oR.y.toFixed(2)}px, 0) rotate(${oR.deg.toFixed(1)}deg) scaleY(${blinkScale.toFixed(3)})`;
    }
  }

  function initHeroPointerInteractions() {
    const hero = $('hero');
    eyeTargetX = window.innerWidth * 0.5;
    eyeTargetY = window.innerHeight * 0.25;
    eyeCurX = eyeTargetX;
    eyeCurY = eyeTargetY;

    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      hero.style.setProperty('--mx', `${(nx * 100).toFixed(2)}%`);
      hero.style.setProperty('--my', `${(ny * 100).toFixed(2)}%`);
      eyeTargetX = e.clientX;
      eyeTargetY = e.clientY;
    });
    hero.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      const r = hero.getBoundingClientRect();
      burstConfetti((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 36, Math.PI * 2, -Math.PI / 2);
    });
  }

  function setupChoreography() {
    layoutHeroCharacter();
    layoutRibbon();
    initHeroPointerInteractions();

    // Lenis smooth inertia scroll
    if (!reduced && typeof window.Lenis === 'function') {
      lenis = new window.Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        gestureOrientation: 'vertical',
        smoothWheel: true
      });
    }

    if (typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined') {
      const gsap = window.gsap;
      const ScrollTrigger = window.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      if (lenis) {
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((time) => lenis.raf(time * 1000));
        gsap.ticker.lagSmoothing(0);
      }

      if (!reduced) {
        // 1. Hero Entrance Stagger
        const heroTl = gsap.timeline({ defaults: { ease: 'expo.out' } });
        heroTl
          .from('.hero__kicker', { y: 20, opacity: 0, duration: 0.9, delay: 0.15 })
          .from('.hero__greeting span', { y: 24, opacity: 0, stagger: 0.14, duration: 0.9 }, '-=0.65')
          .from('.hero__name', { y: 28, scale: 0.94, opacity: 0, duration: 1.2 }, '-=0.55')
          .from(['.hero__tag-left', '.hero__tag-right'], { y: 18, opacity: 0, stagger: 0.1, duration: 0.8 }, '-=0.75')
          .from(['.hero__left', '.hero__right'], { y: 26, opacity: 0, stagger: 0.12, duration: 1.0 }, '-=0.65')
          .from('.hero__quote', { y: 22, opacity: 0, duration: 0.9 }, '-=0.7')
          .from('.hero__scroll', { y: 14, opacity: 0, duration: 0.8 }, '-=0.5');

        gsap.to('.hero__scroll-line', {
          scaleY: 1.45,
          opacity: 0.35,
          duration: 1.1,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut'
        });

        // Hero scroll parallax
        gsap.to('.hero__media', {
          yPercent: 18,
          ease: 'none',
          scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true }
        });
        gsap.to('.hero__grid', {
          y: -48,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true }
        });

        // Helper: Direction-agnostic reveal so slow, rapid, and reverse scrolling never leave elements stuck hidden
        const revealWithGuard = (el, fromVars, toVars, triggerEl = el, startPos = 'top 88%') => {
          let shown = false;
          gsap.set(el, fromVars);
          const show = (fast = false) => {
            if (shown) return;
            shown = true;
            gsap.to(el, {
              ...toVars,
              duration: fast ? 0.35 : (toVars.duration || 1.05),
              ease: toVars.ease || 'expo.out',
              overwrite: 'auto'
            });
          };
          ScrollTrigger.create({
            trigger: triggerEl,
            start: startPos,
            end: 'bottom top',
            onEnter: () => show(false),
            onEnterBack: () => show(false),
            onLeave: () => show(true),
            onRefresh: (self) => {
              if (self.progress > 0) show(true);
            }
          });
        };

        // Masked Heading Reveals across Sections
        document.querySelectorAll('.mask-heading').forEach((heading) => {
          const lines = splitLinesForMask(heading);
          if (!lines.length) return;
          revealWithGuard(
            lines,
            { yPercent: 115, opacity: 0 },
            { yPercent: 0, opacity: 1, stagger: 0.12, duration: 1.15 },
            heading,
            'top 88%'
          );
        });

        // 2. Editorial Note Progress Bar & Memory Reveals
        const memCards = [...document.querySelectorAll('.memory')];
        if (memCards.length) memCards[0].classList.add('is-active');
        gsap.to('#letter-progress-bar', {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.letter__body',
            start: 'top 55%',
            end: 'bottom 80%',
            scrub: 0.4,
            onUpdate: (self) => {
              const activeIdx = Math.min(memCards.length - 1, Math.max(0, Math.floor(self.progress * memCards.length)));
              memCards.forEach((m, k) => m.classList.toggle('is-active', k === activeIdx));
            }
          }
        });

        memCards.forEach((mem) => {
          revealWithGuard(mem, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.95 });
        });

        // 3. Unpinned 100svh Curved Loop-de-Loop Ribbon (matches reference flow + scroll-coupled acceleration)
        ScrollTrigger.create({
          trigger: '#ribbon',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.65,
          onUpdate: (self) => {
            ribbonScrollOffset = self.progress * 0.34;
          }
        });

        // 4. Staggered 4-Column Masonry Parallax + Clip-Path Reveals (zero top empty gap)
        const colFrom = [4, 8, 2, 6];
        const colTo = [-6, -16, -3, -12];
        cols.forEach((col, i) => {
          gsap.fromTo(col, { yPercent: colFrom[i] || 4 }, {
            yPercent: colTo[i] || -8,
            ease: 'none',
            scrollTrigger: { trigger: '#gallery-section', start: 'top bottom', end: 'bottom top', scrub: 0.9 }
          });
        });

        document.querySelectorAll('.gallery-item').forEach((card, idx) => {
          revealWithGuard(
            card,
            { clipPath: 'inset(12% 0% 12% 0%)', y: 34, opacity: 0 },
            { clipPath: 'inset(0% 0% 0% 0%)', y: 0, opacity: 1, duration: 1.0, delay: (idx % 4) * 0.06 },
            card,
            'top 92%'
          );
        });

        // 5. Moments with You Reveal
        revealWithGuard('.panels', { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 1.05 });

        // 8. Sequential Scroll-Fading Wishes Stage + Scroll-Driven Luminous Silk Waves
        const wishEls = [...document.querySelectorAll('.wish')];
        const wishDots = [...document.querySelectorAll('#wishes-dots i')];
        if (wishEls.length) {
          gsap.set(wishEls, { opacity: 0, y: 28, pointerEvents: 'none' });
          const wishesTl = gsap.timeline({
            scrollTrigger: {
              trigger: '#wishes-stage',
              start: 'top 25%',
              end: 'bottom 80%',
              scrub: 0.6,
              onUpdate: (self) => {
                const idx = Math.min(wishEls.length - 1, Math.max(0, Math.floor(self.progress * wishEls.length)));
                wishDots.forEach((d, k) => d.classList.toggle('is-active', k === idx));
              }
            }
          });
          wishEls.forEach((wEl, i) => {
            const slotStart = i;
            wishesTl
              .to(wEl, { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.28, ease: 'power2.out' }, slotStart)
              .to(wEl, { opacity: 1, y: 0, duration: 0.44 }, slotStart + 0.28)
              .to(wEl, { opacity: 0, y: -24, pointerEvents: 'none', duration: 0.26, ease: 'power2.in' }, slotStart + 0.72);
          });
        }

        ScrollTrigger.create({
          trigger: '#wishes-section',
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            silkProgress = self.progress;
          }
        });
      }
    }

    // Anchor smooth scroll via Lenis if active
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const target = document.querySelector(link.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        if (lenis) lenis.scrollTo(target, { duration: 1.4 });
        else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      });
    });

    // Main animation loop for hero eyes, ribbon path sampling, and canvas frames
    function frame(ms) {
      const dt = lastFrameMs ? Math.min(0.05, (ms - lastFrameMs) / 1000) : 0.016;
      lastFrameMs = ms;

      stepHeroEyes(ms);
      renderRibbon(dt);
      stepConfetti();
      renderCrowd(ms);
      renderSilkWaves(ms);
      renderHorizon(ms);

      if (!reduced) requestAnimationFrame(frame);
    }

    if (reduced) {
      renderRibbon(0);
      renderCrowd(0);
      renderSilkWaves(0);
      renderHorizon(0);
    } else {
      requestAnimationFrame(frame);
    }

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      layoutHeroCharacter();
      layoutRibbon();
      resizeConfetti();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      }, 140);
      if (reduced) {
        renderRibbon(0);
        renderCrowd(0);
        renderSilkWaves(0);
        renderHorizon(0);
      }
    });
  }

  // -----------------------------
  // 10. Gate Entry Flow
  // -----------------------------
  function enterExperience(celebrate = false) {
    const gate = $('gate');
    const exp = $('experience');

    const revealMain = () => {
      gate.hidden = true;
      exp.hidden = false;
      window.scrollTo(0, 0);
      if (!experienceStarted) {
        experienceStarted = true;
        setupChoreography();
      }
      if (celebrate && !reduced) {
        setTimeout(() => {
          burstConfetti(0.5, 0.42, 90, Math.PI * 1.4, -Math.PI / 2);
          if (window.innerWidth >= 768) {
            burstConfetti(0.08, 0.72, 42, Math.PI * 0.45, -Math.PI / 3);
            burstConfetti(0.92, 0.72, 42, Math.PI * 0.45, (-2 * Math.PI) / 3);
          }
        }, 1250);
      }
    };

    if (!reduced && typeof window.gsap !== 'undefined' && !gate.hidden) {
      window.gsap.to(gate, {
        opacity: 0,
        duration: 0.75,
        ease: 'power3.inOut',
        onComplete: revealMain
      });
    } else {
      revealMain();
    }
  }

  function updateClock() {
    const diff = +bday - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) {
      $('countdown').hidden = true;
      $('unlock').hidden = false;
      return false;
    }
    const units = [
      ['Days', Math.floor(diff / 86400000)],
      ['Hours', Math.floor(diff / 3600000) % 24],
      ['Minutes', Math.floor(diff / 60000) % 60],
      ['Seconds', Math.floor(diff / 1000) % 60]
    ];
    $('clock').replaceChildren(...units.map(([lbl, num]) => {
      const box = make('div', 'clock-unit');
      box.append(make('strong', '', String(num).padStart(2, '0')), make('small', '', lbl));
      return box;
    }));
    return true;
  }

  $('ready-btn').onclick = () => {
    if (c.music) playAudioSafe();
    enterExperience(true);
  };

  $('unlock').onsubmit = (e) => {
    e.preventDefault();
    if ($('pin').value === String(c.passcode)) {
      if (c.music) playAudioSafe();
      enterExperience(true);
    } else {
      $('error').textContent = 'Not quite. Try again.';
      $('pin').select();
    }
  };

  // Boot Gate (accessible year-round unless countdownLock is explicitly enabled)
  $('gate').hidden = false;
  if (c.preview) {
    $('ready-curtain').hidden = false;
  } else if (c.countdownLock && updateClock()) {
    $('countdown').hidden = false;
    const timer = setInterval(() => {
      if (!updateClock()) clearInterval(timer);
    }, 1000);
  } else {
    $('unlock').hidden = false;
  }
  }

  bootstrap();
})();
