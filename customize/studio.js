'use strict';

(() => {
  const DRAFT_KEY = 'bday_customizer_draft';
  const base = window.CONFIG || {};

  // Deep clone initial config so edits remain clean
  let state = JSON.parse(JSON.stringify(base));
  const uploadedFiles = new Map(); // assetPath -> File (used if saving directly to project folder)
  let activeAudioObjectUrl = '';

  function openMediaDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('No IndexedDB'));
      const req = indexedDB.open('bday_studio_db', 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('media')) req.result.createObjectStore('media');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPutMusic(val) {
    try {
      const db = await openMediaDb();
      const tx = db.transaction('media', 'readwrite');
      if (val) tx.objectStore('media').put(val, 'music');
      else tx.objectStore('media').delete('music');
    } catch {}
  }

  async function idbGetMusic() {
    try {
      const db = await openMediaDb();
      return await new Promise((resolve) => {
        const tx = db.transaction('media', 'readonly');
        const req = tx.objectStore('media').get('music');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch { return null; }
  }

  // Restore any saved draft so refreshing /customize keeps work in progress
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        delete parsed.supabase;
        state = Object.assign(state, parsed);
      }
    }
  } catch {}
  if (state.music === '__IDB_MUSIC__') {
    idbGetMusic().then((dataUrl) => {
      if (dataUrl) {
        state.music = dataUrl;
        if (STEPS[currentStep]?.id === 'wishes') render();
      }
    });
  }

  const STEPS = [
    { id: 'basics', label: '1. Recipient & DOB', title: 'Who & When', desc: 'Set their name, your name, the birthday date & time, and whether the countdown & passcode gate is active.' },
    { id: 'hero', label: '2. Hero & Cover', title: 'Hero Opening & Cover', desc: 'Upload a Hero photo (or keep the interactive knitted mascot) and review every opening line.' },
    { id: 'letter', label: '3. Letter & Memories', title: 'Personal Note & Memories', desc: 'Upload the framed portrait beside your letter and review each memory row one by one.' },
    { id: 'gallery', label: '4. Gallery & Ribbon', title: 'Photos for Ribbon & Gallery', desc: 'Upload, reorder, or replace the photos that flow along the curved birthday ribbon and 4-column gallery.' },
    { id: 'chapters', label: '5. Panels & Quotes', title: 'Chapters & Heartfelt Quotes', desc: 'Pair titles with your expanding photo panels and review the quotes that drift across the marquee.' },
    { id: 'wishes', label: '6. Wishes & Music', title: 'Universe, Wishes & Music', desc: 'Review the closing wishes, add your background music, and customize the final horizon lines.' },
    { id: 'export', label: '7. Review & Save', title: 'Review, Save & Publish', desc: 'Verify your entire personalization checklist and save directly to your folder or download config.js.' }
  ];

  let currentStep = 0;
  let refreshTimer = 0;
  let exportEmbedImages = true;

  const $ = (id) => document.getElementById(id);
  const stepNav = $('step-nav');
  const stepContainer = $('step-container');
  const previewFrame = $('preview-frame');
  const previewStage = $('preview-stage');

  // Helper: parse/format ISO datetime +05:30 cleanly
  function parseDateParts(iso) {
    const m = String(iso || '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2})?([+-]\d{2}:\d{2}|Z)?$/);
    if (m) return { date: m[1], time: m[2], tz: m[3] || '+05:30' };
    return { date: '2027-11-08', time: '00:00', tz: '+05:30' };
  }

  // Helper: resolve relative image paths from customize/ folder
  function previewSrc(src) {
    if (!src) return '';
    if (/^(data:|blob:|https?:|\/)/i.test(src)) return src;
    return '../' + src.replace(/^\.\//, '');
  }

  // Compress image to clean JPEG DataURL so embedded exports stay lightweight
  function fileToCompressedDataUrl(file, maxDim = 1280, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(String(reader.result));
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  async function syncDraft(reloadNow = false) {
    const draftCopy = JSON.parse(JSON.stringify(state));
    delete draftCopy.supabase;
    if (draftCopy.music && draftCopy.music.startsWith('data:')) {
      await idbPutMusic(draftCopy.music);
    }
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draftCopy));
    } catch {
      // If media exceeds 5MB localStorage limit, store marker and rely on IndexedDB + postMessage
      if (draftCopy.music && draftCopy.music.startsWith('data:')) {
        draftCopy.music = '__IDB_MUSIC__';
      }
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draftCopy)); } catch {}
    }
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (previewFrame && previewFrame.contentWindow) {
        previewFrame.src = `../index.html?previewFrame=1&t=${Date.now()}`;
      }
    }, reloadNow ? 10 : 420);
  }

  function el(tag, cls, txt) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (txt !== undefined) node.textContent = txt;
    return node;
  }

  function makeTextField({ label, value, hint, onChange, multiline = false, type = 'text', maxLength }) {
    const wrap = el('div', 'field');
    wrap.append(el('label', '', label));
    const ctrl = document.createElement(multiline ? 'textarea' : 'input');
    if (!multiline) {
      ctrl.type = type;
      ctrl.className = 'input';
      if (maxLength) ctrl.maxLength = maxLength;
    }
    ctrl.value = value ?? '';
    ctrl.oninput = () => {
      onChange(ctrl.value);
      syncDraft();
    };
    wrap.append(ctrl);
    if (hint) wrap.append(el('small', '', hint));
    return wrap;
  }

  function renderNav() {
    stepNav.replaceChildren();
    STEPS.forEach((s, idx) => {
      const btn = el('button', `step-pill${idx === currentStep ? ' is-active' : ''}`, s.label);
      btn.type = 'button';
      btn.onclick = () => { currentStep = idx; render(); };
      stepNav.append(btn);
    });
    $('progress-fill').style.width = `${((currentStep + 1) / STEPS.length) * 100}%`;
    $('step-counter').textContent = `Step ${currentStep + 1} of ${STEPS.length}`;
    $('btn-prev').disabled = currentStep === 0;
    $('btn-next').textContent = currentStep === STEPS.length - 1 ? 'Open Full Preview ↗' : 'Next Step →';
  }

  function renderStep1(root) {
    const grid = el('div', 'field-grid');
    grid.append(
      makeTextField({
        label: 'Recipient Name',
        value: state.name,
        hint: 'Shown in the Hero, Letter, Ribbon, and Footer.',
        onChange: (v) => { state.name = v; }
      }),
      makeTextField({
        label: 'From / Sender Name',
        value: state.sender,
        hint: 'Shown under the letter sign-off and footer credit.',
        onChange: (v) => { state.sender = v; }
      })
    );

    const dp = parseDateParts(state.birthday);
    const dateField = makeTextField({
      label: 'Birthday / DOB Date',
      type: 'date',
      value: dp.date,
      hint: 'Controls countdown, Hero date pill, and Roman numeral date.',
      onChange: (v) => {
        const cur = parseDateParts(state.birthday);
        state.birthday = `${v || cur.date}T${cur.time}:00${cur.tz}`;
      }
    });
    const timeField = makeTextField({
      label: 'Unlock Time (24h)',
      type: 'time',
      value: dp.time,
      hint: 'Countdown reaches 00:00 at this time.',
      onChange: (v) => {
        const cur = parseDateParts(state.birthday);
        state.birthday = `${cur.date}T${v || '00:00'}:00${cur.tz}`;
      }
    });
    grid.append(dateField, timeField);

    grid.append(
      makeTextField({
        label: '4-Digit Passcode',
        value: state.passcode,
        maxLength: 4,
        hint: 'Used to unlock the surprise when Preview Mode is turned off.',
        onChange: (v) => { state.passcode = v.replace(/\D/g, '').slice(0, 4); }
      }),
      makeTextField({
        label: 'Passcode Hint',
        value: state.hint,
        hint: 'Shown beneath the passcode input.',
        onChange: (v) => { state.hint = v; }
      })
    );
    root.append(grid);

    const toggle = el('div', 'toggle-row');
    const info = el('div');
    info.append(
      el('strong', '', 'Preview Mode (Skip Passcode Gate)'),
      el('div', '', '')
    );
    info.lastChild.append(el('small', '', 'Keep checked while editing. Uncheck before sharing so your 4-digit passcode is required.'));
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = Boolean(state.preview);
    chk.onchange = () => {
      state.preview = chk.checked;
      syncDraft(true);
    };
    toggle.append(info, chk);
    root.append(toggle);

    const lockToggle = el('div', 'toggle-row');
    const lockInfo = el('div');
    lockInfo.append(
      el('strong', '', 'Lock Until Birthday Date (Countdown)'),
      el('div', '', '')
    );
    lockInfo.lastChild.append(el('small', '', 'Off by default so the site stays accessible throughout the year with the passcode. Turn on only if you want a countdown lock until the birthday.'));
    const lockChk = document.createElement('input');
    lockChk.type = 'checkbox';
    lockChk.checked = Boolean(state.countdownLock);
    lockChk.onchange = () => {
      state.countdownLock = lockChk.checked;
      syncDraft(true);
    };
    lockToggle.append(lockInfo, lockChk);
    root.append(lockToggle);
  }

  function renderHeroStep(root) {
    const box = el('div', 'upload-box');
    const img = el('img', 'upload-box__thumb');
    img.src = previewSrc(state.heroPhoto || 'assets/hero-character.jpg');
    img.alt = 'Hero cover preview';

    const info = el('div', 'upload-box__info');
    info.append(
      el('strong', '', 'Hero Cover Image'),
      el('small', '', 'Keep the interactive eye-rotating mascot or upload your own portrait.')
    );

    const actions = el('div', 'upload-box__actions');
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.hidden = true;
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const dataUrl = await fileToCompressedDataUrl(file);
      state.heroPhoto = dataUrl;
      uploadedFiles.set(`assets/photos/${file.name}`, file);
      img.src = dataUrl;
      syncDraft(true);
    };

    const pickBtn = el('button', 'btn btn--gold', 'Upload Hero Photo');
    pickBtn.type = 'button';
    pickBtn.onclick = () => fileInput.click();

    const mascotBtn = el('button', 'btn btn--ghost', 'Use Cute Mascot');
    mascotBtn.type = 'button';
    mascotBtn.onclick = () => {
      state.heroPhoto = 'assets/hero-character.jpg';
      img.src = previewSrc(state.heroPhoto);
      syncDraft(true);
    };

    actions.append(fileInput, pickBtn, mascotBtn);
    info.append(actions);
    box.append(img, info);
    root.append(box);

    const grid = el('div', 'field-grid');
    grid.append(
      makeTextField({ label: 'Top Eyebrow', value: state.heroKicker, onChange: (v) => { state.heroKicker = v; } }),
      makeTextField({ label: 'Right Pill Tag', value: state.heroTagRight, onChange: (v) => { state.heroTagRight = v; } }),
      makeTextField({
        label: 'Left Statement (2 lines)',
        value: (state.heroLeftLines || []).join('\n'),
        multiline: true,
        onChange: (v) => { state.heroLeftLines = v.split('\n').filter(Boolean); }
      }),
      makeTextField({
        label: 'Right Statement (2 lines)',
        value: (state.heroRightLines || []).join('\n'),
        multiline: true,
        onChange: (v) => { state.heroRightLines = v.split('\n').filter(Boolean); }
      }),
      makeTextField({
        label: 'Left Words (comma separated)',
        value: (state.heroLeftWords || []).join(', '),
        onChange: (v) => { state.heroLeftWords = v.split(',').map((s) => s.trim()).filter(Boolean); }
      }),
      makeTextField({ label: 'Right Side Note', value: state.heroRightNote, onChange: (v) => { state.heroRightNote = v; } })
    );
    const introField = makeTextField({
      label: 'Bottom Hero Quote',
      value: state.intro,
      multiline: true,
      onChange: (v) => { state.intro = v; }
    });
    introField.classList.add('field--full');
    grid.append(introField);
    root.append(grid);
  }

  function renderLetterStep(root) {
    const box = el('div', 'upload-box');
    const img = el('img', 'upload-box__thumb');
    img.src = previewSrc(state.letterPhoto || (state.photos && state.photos[state.photos.length - 1]) || '');
    img.alt = 'Letter photo preview';

    const info = el('div', 'upload-box__info');
    info.append(
      el('strong', '', 'Letter Polaroid Photo'),
      el('small', '', 'Appears inside the sticky white polaroid frame next to your memories.')
    );

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.hidden = true;
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const dataUrl = await fileToCompressedDataUrl(file);
      state.letterPhoto = dataUrl;
      uploadedFiles.set(`assets/photos/${file.name}`, file);
      img.src = dataUrl;
      syncDraft(true);
    };

    const pickBtn = el('button', 'btn btn--gold', 'Upload Letter Photo');
    pickBtn.type = 'button';
    pickBtn.onclick = () => fileInput.click();
    info.append(fileInput, pickBtn);
    box.append(img, info);
    root.append(box);

    const list = el('div', 'stack-list');
    (state.memories || []).forEach(([title, body], idx) => {
      const card = el('div', 'item-card');
      const head = el('div', 'item-card__head');
      head.append(el('strong', '', `MEMORY ${String(idx + 1).padStart(2, '0')}`));
      const del = el('button', 'btn btn--danger', 'Remove');
      del.type = 'button';
      del.onclick = () => {
        state.memories.splice(idx, 1);
        syncDraft(true);
        render();
      };
      head.append(del);

      card.append(
        head,
        makeTextField({ label: 'Heading', value: title, onChange: (v) => { state.memories[idx][0] = v; } }),
        makeTextField({ label: 'Message', value: body, multiline: true, onChange: (v) => { state.memories[idx][1] = v; } })
      );
      list.append(card);
    });
    root.append(list);

    const addBtn = el('button', 'btn btn--ghost', '+ Add Another Memory');
    addBtn.type = 'button';
    addBtn.onclick = () => {
      state.memories.push(['New memory', 'Write something heartfelt here.']);
      syncDraft(true);
      render();
    };
    root.append(addBtn);
  }

  function renderGalleryStep(root) {
    root.append(makeTextField({
      label: 'Birthday Ribbon Subtitle',
      value: state.ribbonSubtitle,
      onChange: (v) => { state.ribbonSubtitle = v; }
    }));

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.multiple = true;
    fileInput.hidden = true;

    const handleFiles = async (files) => {
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await fileToCompressedDataUrl(file);
        state.photos.push(dataUrl);
        uploadedFiles.set(`assets/photos/${file.name}`, file);
      }
      syncDraft(true);
      render();
    };

    fileInput.onchange = () => { if (fileInput.files?.length) handleFiles([...fileInput.files]); };

    const drop = el('div', 'dropzone');
    drop.append(
      el('p', '', 'Drop photos here or click to upload'),
      el('small', '', 'Used in the Curved Ribbon, 4-Column Gallery, and Expanding Chapter Panels.')
    );
    drop.onclick = () => fileInput.click();
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('is-dragover'); };
    drop.ondragleave = () => drop.classList.remove('is-dragover');
    drop.ondrop = (e) => {
      e.preventDefault();
      drop.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.length) handleFiles([...e.dataTransfer.files]);
    };
    root.append(fileInput, drop);

    const grid = el('div', 'photo-grid');
    (state.photos || []).forEach((src, i) => {
      const card = el('div', 'photo-card');
      const im = el('img');
      im.src = previewSrc(src);
      im.alt = `Photo ${i + 1}`;

      const name = el('div', 'photo-card__name', src.startsWith('data:') ? `Uploaded Photo #${i + 1}` : src.split('/').pop());

      const controls = el('div', 'photo-card__controls');
      const left = el('button', 'icon-btn', '←');
      left.type = 'button';
      left.title = 'Move earlier';
      left.disabled = i === 0;
      left.onclick = () => {
        [state.photos[i - 1], state.photos[i]] = [state.photos[i], state.photos[i - 1]];
        syncDraft(true);
        render();
      };

      const right = el('button', 'icon-btn', '→');
      right.type = 'button';
      right.title = 'Move later';
      right.disabled = i === state.photos.length - 1;
      right.onclick = () => {
        [state.photos[i + 1], state.photos[i]] = [state.photos[i], state.photos[i + 1]];
        syncDraft(true);
        render();
      };

      const swapInput = document.createElement('input');
      swapInput.type = 'file';
      swapInput.accept = 'image/*';
      swapInput.hidden = true;
      swapInput.onchange = async () => {
        const f = swapInput.files?.[0];
        if (!f) return;
        state.photos[i] = await fileToCompressedDataUrl(f);
        uploadedFiles.set(`assets/photos/${f.name}`, f);
        syncDraft(true);
        render();
      };
      const swap = el('button', 'icon-btn', 'Replace');
      swap.type = 'button';
      swap.onclick = () => swapInput.click();

      const del = el('button', 'icon-btn', '×');
      del.type = 'button';
      del.title = 'Remove photo';
      del.onclick = () => {
        state.photos.splice(i, 1);
        syncDraft(true);
        render();
      };

      controls.append(left, right, swapInput, swap, del);
      card.append(im, name, controls);
      grid.append(card);
    });
    root.append(grid);
  }

  function renderChaptersStep(root) {
    root.append(el('small', '', 'Each expanding panel pairs with the corresponding photo in your Gallery list.'));
    const chList = el('div', 'stack-list');
    chList.style.marginTop = '0.85rem';
    (state.chapters || []).forEach((label, i) => {
      const row = el('div', 'chapter-row');
      const thumb = el('img');
      const p = state.photos && state.photos.length ? state.photos[i % state.photos.length] : '';
      thumb.src = previewSrc(p);
      thumb.alt = label;
      row.append(
        thumb,
        makeTextField({
          label: `Moment ${String(i + 1).padStart(2, '0')} Title`,
          value: label,
          onChange: (v) => { state.chapters[i] = v; }
        })
      );
      chList.append(row);
    });
    root.append(chList);

    const qHead = el('div', 'step-head');
    qHead.style.marginTop = '2rem';
    qHead.append(el('small', '', 'MARQUEE QUOTES'), el('p', '', 'Review or add quotes that drift across the dual marquee.'));
    root.append(qHead);

    const qList = el('div', 'stack-list');
    (state.quotes || []).forEach((q, idx) => {
      const text = Array.isArray(q) ? q[0] : q;
      const card = el('div', 'item-card');
      const head = el('div', 'item-card__head');
      head.append(el('strong', '', `QUOTE ${String(idx + 1).padStart(2, '0')}`));
      const del = el('button', 'btn btn--danger', 'Remove');
      del.type = 'button';
      del.onclick = () => { state.quotes.splice(idx, 1); syncDraft(true); render(); };
      head.append(del);
      card.append(head, makeTextField({
        label: 'Quote Line',
        value: text,
        multiline: true,
        onChange: (v) => { state.quotes[idx] = v; }
      }));
      qList.append(card);
    });
    root.append(qList);

    const addQ = el('button', 'btn btn--ghost', '+ Add Quote');
    addQ.type = 'button';
    addQ.onclick = () => { state.quotes.push('Add another favorite memory or line here.'); syncDraft(true); render(); };
    root.append(addQ);
  }

  function renderWishesStep(root) {
    // Music uploader + instant preview player
    const musicBox = el('div', 'upload-box');
    const musicInfo = el('div', 'upload-box__info');
    const isCustomMusic = state.music && (state.music.startsWith('data:') || state.music === '__IDB_MUSIC__');
    const displayLabel = isCustomMusic
      ? `Uploaded: ${state.musicName || 'Custom Audio'}`
      : (state.music || 'None');
    musicInfo.append(
      el('strong', '', 'Background Music (.mp3 / .m4a / .mp4 / .wav / .ogg)'),
      el('small', '', `Current: ${displayLabel}`)
    );

    const player = document.createElement('audio');
    player.controls = true;
    player.preload = 'metadata';
    player.style.width = '100%';
    player.style.height = '36px';
    player.style.marginTop = '0.25rem';
    if (activeAudioObjectUrl) player.src = activeAudioObjectUrl;
    else if (state.music && state.music !== '__IDB_MUSIC__') player.src = previewSrc(state.music);

    const audioInput = document.createElement('input');
    audioInput.type = 'file';
    audioInput.accept = 'audio/*,.mp3,.m4a,.mp4,.wav,.ogg,.aac,.webm';
    audioInput.hidden = true;
    audioInput.onchange = async () => {
      const file = audioInput.files?.[0];
      if (!file) return;
      if (activeAudioObjectUrl) URL.revokeObjectURL(activeAudioObjectUrl);
      activeAudioObjectUrl = URL.createObjectURL(file);
      uploadedFiles.set(`assets/music/${file.name}`, file);
      state.musicName = file.name;
      state.music = await fileToDataUrl(file);
      await syncDraft(true);
      render();
    };

    const actions = el('div', 'upload-box__actions');
    const musicBtn = el('button', 'btn btn--gold', 'Upload MP3 / Audio');
    musicBtn.type = 'button';
    musicBtn.onclick = () => audioInput.click();

    const resetMusicBtn = el('button', 'btn btn--ghost', 'Use Default Music');
    resetMusicBtn.type = 'button';
    resetMusicBtn.onclick = async () => {
      if (activeAudioObjectUrl) {
        URL.revokeObjectURL(activeAudioObjectUrl);
        activeAudioObjectUrl = '';
      }
      state.music = base.music || 'assets/music/birthday.mp3';
      delete state.musicName;
      await idbPutMusic(null);
      await syncDraft(true);
      render();
    };

    actions.append(audioInput, musicBtn, resetMusicBtn);
    musicInfo.append(player, actions);
    musicBox.append(musicInfo);
    root.append(musicBox);

    root.append(
      makeTextField({ label: 'Universe Main Line', value: state.universeTitle, onChange: (v) => { state.universeTitle = v; } }),
      makeTextField({ label: 'Universe Gold Subline', value: state.universeSubtitle, onChange: (v) => { state.universeSubtitle = v; } })
    );

    const wishList = el('div', 'stack-list');
    (state.wishes || []).forEach(([title, body], idx) => {
      const card = el('div', 'item-card');
      card.append(
        el('strong', '', `SCROLL WISH ${idx + 1}`),
        makeTextField({ label: 'Label', value: title, onChange: (v) => { state.wishes[idx][0] = v; } }),
        makeTextField({ label: 'Wish Message', value: body, multiline: true, onChange: (v) => { state.wishes[idx][1] = v; } })
      );
      wishList.append(card);
    });
    root.append(wishList);

    const grid = el('div', 'field-grid');
    grid.append(
      makeTextField({ label: 'Closing Line', value: state.closing, onChange: (v) => { state.closing = v; } }),
      makeTextField({ label: 'Footer Lead', value: state.footerLead, onChange: (v) => { state.footerLead = v; } }),
      makeTextField({ label: 'Footer Gold Highlight', value: state.footerHighlight, onChange: (v) => { state.footerHighlight = v; } })
    );
    root.append(grid);
  }

  function buildConfigSource(embedMedia) {
    const out = JSON.parse(JSON.stringify(state));
    delete out.musicName;
    if (!embedMedia) {
      let idx = 1;
      if (out.heroPhoto && out.heroPhoto.startsWith('data:')) out.heroPhoto = 'assets/photos/hero-custom.jpg';
      if (out.letterPhoto && out.letterPhoto.startsWith('data:')) out.letterPhoto = 'assets/photos/letter-custom.jpg';
      if (out.music && (out.music.startsWith('data:') || out.music === '__IDB_MUSIC__')) {
        out.music = `assets/music/${state.musicName || 'birthday.mp3'}`;
      }
      out.photos = (out.photos || []).map((p) => (
        p.startsWith('data:') ? `assets/photos/photo-${String(idx++).padStart(2, '0')}.jpg` : p
      ));
    }
    return `// Generated by Birthday Experience Studio\nwindow.CONFIG = ${JSON.stringify(out, null, 2)};\n`;
  }

  function encodeShareHash(cfg) {
    const clean = JSON.parse(JSON.stringify(cfg));
    delete clean.musicName;
    delete clean.supabase;
    if (clean.heroPhoto && clean.heroPhoto.startsWith('data:')) clean.heroPhoto = base.heroPhoto || 'assets/hero-character.jpg';
    if (clean.letterPhoto && clean.letterPhoto.startsWith('data:')) clean.letterPhoto = base.letterPhoto || 'assets/photos/photo-12.jpg';
    if (clean.music && (clean.music.startsWith('data:') || clean.music === '__IDB_MUSIC__')) clean.music = base.music || 'assets/music/birthday.mp3';
    clean.photos = (clean.photos || []).filter((p) => !p.startsWith('data:'));
    if (!clean.photos.length && Array.isArray(base.photos)) clean.photos = base.photos;
    const bytes = new TextEncoder().encode(JSON.stringify(clean));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const targetBase = window.location.protocol === 'file:' ? '../index.html' : '../';
    return new URL(`${targetBase}#share=${b64}`, window.location.href).href;
  }

  async function uploadDataUrlToSupabase(dataUrl, objectPath, sb, fallbackType) {
    const baseUrl = String(sb.url).replace(/\/+$/, '');
    const bucket = sb.bucket || 'birthday-media';
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const mime = blob.type || fallbackType;
    const headers = {
      apikey: sb.anonKey,
      'Content-Type': mime,
      'x-upsert': 'false'
    };
    if (String(sb.anonKey).startsWith('eyJ')) headers.Authorization = `Bearer ${sb.anonKey}`;
    const up = await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`, {
      method: 'POST',
      headers,
      body: blob
    });
    if (!up.ok) {
      const msg = await up.text();
      throw new Error(`Upload failed (${up.status}): ${msg}`);
    }
    return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`;
  }

  async function publishToSupabase(onProgress) {
    const sb = base.supabase || {};
    const baseUrl = String(sb.url || '').replace(/\/+$/, '');
    const anonKey = String(sb.anonKey || '').trim();
    const table = sb.table || 'birthday_sites';
    if (!baseUrl || !anonKey) {
      throw new Error('Supabase URL & anonKey are not set yet in config.js. Run supabase/schema.sql in Supabase and paste them into config.js.');
    }

    const slug = (state.name || 'gift').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 16) || 'gift';
    const rand = Math.random().toString(36).slice(2, 8);
    const siteId = `${slug}-${rand}`;

    const published = JSON.parse(JSON.stringify(state));
    delete published.musicName;
    delete published.supabase;

    if (published.music === '__IDB_MUSIC__') {
      const idbMusic = await idbGetMusic();
      if (idbMusic) published.music = idbMusic;
    }

    if (published.heroPhoto && published.heroPhoto.startsWith('data:')) {
      onProgress('Uploading Hero photo...');
      published.heroPhoto = await uploadDataUrlToSupabase(published.heroPhoto, `sites/${siteId}/hero.jpg`, sb, 'image/jpeg');
    }
    if (published.letterPhoto && published.letterPhoto.startsWith('data:')) {
      onProgress('Uploading Letter photo...');
      published.letterPhoto = await uploadDataUrlToSupabase(published.letterPhoto, `sites/${siteId}/letter.jpg`, sb, 'image/jpeg');
    }

    const outPhotos = [];
    const list = published.photos || [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p && p.startsWith('data:')) {
        onProgress(`Uploading gallery photo ${i + 1} of ${list.length}...`);
        outPhotos.push(await uploadDataUrlToSupabase(p, `sites/${siteId}/photo-${String(i + 1).padStart(2, '0')}.jpg`, sb, 'image/jpeg'));
      } else if (p) {
        outPhotos.push(p);
      }
    }
    published.photos = outPhotos;

    if (published.music && published.music.startsWith('data:')) {
      onProgress('Uploading music file...');
      const extMatch = (state.musicName || '').match(/\.([a-z0-9]{2,5})$/i);
      const ext = extMatch ? extMatch[1].toLowerCase() : 'mp3';
      published.music = await uploadDataUrlToSupabase(published.music, `sites/${siteId}/music.${ext}`, sb, 'audio/mpeg');
    }

    onProgress('Saving shareable birthday link...');
    const rowHeaders = {
      apikey: anonKey,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    };
    if (anonKey.startsWith('eyJ')) rowHeaders.Authorization = `Bearer ${anonKey}`;
    const rowRes = await fetch(`${baseUrl}/rest/v1/${encodeURIComponent(table)}`, {
      method: 'POST',
      headers: rowHeaders,
      body: JSON.stringify({ id: siteId, config: published })
    });
    if (!rowRes.ok) {
      const msg = await rowRes.text();
      throw new Error(`Could not save birthday config (${rowRes.status}): ${msg}`);
    }

    const targetBase = window.location.protocol === 'file:' ? '../index.html' : '../';
    return new URL(`${targetBase}?id=${encodeURIComponent(siteId)}`, window.location.href).href;
  }

  function renderExportStep(root) {
    const summary = el('div', 'export-card');
    summary.append(
      el('h3', '', `Ready for ${state.name || 'Someone Special'}`),
      el('p', '', `Recipient: ${state.name} • Birthday: ${state.birthday} • Gate: ${state.preview ? 'Open ("Are You Ready?")' : `Passcode (${state.passcode})`} • Photos: ${(state.photos || []).length} • Memories: ${(state.memories || []).length}`)
    );
    root.append(summary);

    // Cloud Publish Card (Supabase)
    const sb = base.supabase || {};
    const sbConfigured = Boolean(String(sb.url || '').trim() && String(sb.anonKey || '').trim());
    const publishCard = el('div', 'export-card');
    publishCard.append(
      el('h3', '', 'Publish & Get Shareable Link'),
      el('p', '', sbConfigured
        ? 'Uploads your custom photos & music to Supabase Storage and creates a permanent shareable URL you can send to anyone.'
        : 'Add your Supabase Project URL and anonKey in config.js (after running supabase/schema.sql) to enable cloud photo/music uploads and short ?id= links. You can still generate a text-only share link below.')
    );

    const linkBox = el('div', 'field');
    linkBox.hidden = true;
    const linkInput = document.createElement('input');
    linkInput.type = 'text';
    linkInput.className = 'input';
    linkInput.readOnly = true;
    linkBox.append(el('label', '', 'Shareable Birthday Link'), linkInput);

    const pubStatus = el('div', 'status-banner');
    pubStatus.hidden = true;

    const pubActions = el('div', 'export-actions');
    const publishBtn = el('button', 'btn btn--gold', '🚀 Publish & Create Shareable Link');
    publishBtn.type = 'button';

    const copyBtn = el('button', 'btn btn--ghost', 'Copy Link');
    copyBtn.type = 'button';
    copyBtn.hidden = true;
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(linkInput.value);
        copyBtn.textContent = 'Copied ✓';
        setTimeout(() => { copyBtn.textContent = 'Copy Link'; }, 2000);
      } catch {
        linkInput.select();
      }
    };

    const openBtn = el('a', 'btn btn--ghost', 'Open Link ↗');
    openBtn.target = '_blank';
    openBtn.hidden = true;

    publishBtn.onclick = async () => {
      publishBtn.disabled = true;
      pubStatus.hidden = false;
      pubStatus.textContent = 'Preparing upload...';
      try {
        const shareUrl = await publishToSupabase((msg) => { pubStatus.textContent = msg; });
        linkInput.value = shareUrl;
        openBtn.href = shareUrl;
        linkBox.hidden = false;
        copyBtn.hidden = false;
        openBtn.hidden = false;
        pubStatus.textContent = 'Published! Copy the link above and send it to your recipient.';
      } catch (err) {
        pubStatus.textContent = err.message || 'Publish failed.';
      } finally {
        publishBtn.disabled = false;
      }
    };

    const textLinkBtn = el('button', 'btn btn--ghost', '🔗 Copy Text-Only Link (#share)');
    textLinkBtn.type = 'button';
    textLinkBtn.onclick = async () => {
      const shareUrl = encodeShareHash(state);
      linkInput.value = shareUrl;
      openBtn.href = shareUrl;
      linkBox.hidden = false;
      copyBtn.hidden = false;
      openBtn.hidden = false;
      pubStatus.hidden = false;
      pubStatus.textContent = 'Generated instant #share link (includes all custom text, dates & passcode; uses built-in photos & music).';
      try { await navigator.clipboard.writeText(shareUrl); } catch {}
    };

    pubActions.append(publishBtn, textLinkBtn, copyBtn, openBtn);
    publishCard.append(pubActions, linkBox, pubStatus);
    root.append(publishCard);

    const saveCard = el('div', 'export-card');
    saveCard.append(
      el('h3', '', 'Self-Host Option — Download Ready-to-Use config.js'),
      el('p', '', 'Downloads your customized config.js if you want to host your own copy directly.')
    );

    const embedToggle = el('div', 'toggle-row');
    const tInfo = el('div');
    tInfo.append(
      el('strong', '', 'Embed uploaded photos inside config.js'),
      el('div', '')
    );
    tInfo.lastChild.append(el('small', '', 'Recommended if uploading from browser so you do not have to copy individual image files manually.'));
    const tChk = document.createElement('input');
    tChk.type = 'checkbox';
    tChk.checked = exportEmbedImages;
    tChk.onchange = () => { exportEmbedImages = tChk.checked; };
    embedToggle.append(tInfo, tChk);
    saveCard.append(embedToggle);

    const actions = el('div', 'export-actions');
    const dlBtn = el('button', 'btn btn--gold', '⬇ Download config.js');
    dlBtn.type = 'button';
    dlBtn.onclick = () => {
      const blob = new Blob([buildConfigSource(exportEmbedImages)], { type: 'application/javascript' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'config.js';
      a.click();
      URL.revokeObjectURL(a.href);
      statusBox.hidden = false;
      statusBox.textContent = 'Downloaded config.js! Replace birthday-website-v2/config.js with this file.';
    };

    const folderBtn = el('button', 'btn btn--ghost', '📁 Save Directly to Project Folder');
    folderBtn.type = 'button';
    folderBtn.onclick = async () => {
      if (!window.showDirectoryPicker) {
        statusBox.hidden = false;
        statusBox.textContent = 'Direct folder saving requires Chrome or Edge over http(s):// or localhost. Use "Download config.js" instead.';
        return;
      }
      try {
        const dir = await window.showDirectoryPicker({ mode: 'readwrite' });
        const cfgHandle = await dir.getFileHandle('config.js', { create: true });
        const writable = await cfgHandle.createWritable();
        await writable.write(buildConfigSource(true));
        await writable.close();
        statusBox.hidden = false;
        statusBox.textContent = 'Saved config.js directly into your selected project folder!';
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          statusBox.hidden = false;
          statusBox.textContent = `Could not write folder (${err.message}). Use "Download config.js" instead.`;
        }
      }
    };

    const resetBtn = el('button', 'btn btn--danger', 'Reset Draft to Original config.js');
    resetBtn.type = 'button';
    resetBtn.onclick = async () => {
      localStorage.removeItem(DRAFT_KEY);
      await idbPutMusic(null);
      if (activeAudioObjectUrl) {
        URL.revokeObjectURL(activeAudioObjectUrl);
        activeAudioObjectUrl = '';
      }
      state = JSON.parse(JSON.stringify(window.CONFIG || {}));
      await syncDraft(true);
      render();
      statusBox.hidden = false;
      statusBox.textContent = 'Draft reset to original config.js values.';
    };

    const statusBox = el('div', 'status-banner');
    statusBox.hidden = true;

    actions.append(dlBtn, folderBtn, resetBtn);
    saveCard.append(actions, statusBox);
    root.append(saveCard);
  }

  function render() {
    renderNav();
    const step = STEPS[currentStep];
    stepContainer.replaceChildren();

    const head = el('div', 'step-head');
    head.append(el('small', '', step.label), el('h2', '', step.title), el('p', '', step.desc));
    stepContainer.append(head);

    if (step.id === 'basics') renderStep1(stepContainer);
    else if (step.id === 'hero') renderHeroStep(stepContainer);
    else if (step.id === 'letter') renderLetterStep(stepContainer);
    else if (step.id === 'gallery') renderGalleryStep(stepContainer);
    else if (step.id === 'chapters') renderChaptersStep(stepContainer);
    else if (step.id === 'wishes') renderWishesStep(stepContainer);
    else if (step.id === 'export') renderExportStep(stepContainer);
  }

  $('btn-prev').onclick = () => {
    if (currentStep > 0) { currentStep--; render(); }
  };
  $('btn-next').onclick = () => {
    if (currentStep < STEPS.length - 1) {
      currentStep++;
      render();
    } else {
      syncDraft(false);
      window.open('../index.html?draft=1', '_blank');
    }
  };
  $('btn-jump-export').onclick = () => {
    currentStep = STEPS.length - 1;
    render();
  };
  $('btn-full-preview').onclick = () => {
    syncDraft(false);
    window.open('../index.html?draft=1', '_blank');
  };
  $('btn-refresh-preview').onclick = () => syncDraft(true);

  document.querySelectorAll('[data-device]').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('[data-device]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      previewStage.classList.toggle('is-mobile', btn.dataset.device === 'mobile');
    };
  });

  // Post large media (audio) to preview iframe on load in case IndexedDB is isolated on file://
  if (previewFrame) {
    previewFrame.addEventListener('load', () => {
      try {
        if (state.music && state.music.startsWith('data:') && previewFrame.contentWindow) {
          previewFrame.contentWindow.postMessage({ type: 'bday-music', music: state.music }, '*');
        }
      } catch {}
    });
  }

  // Ensure initial draft exists for live iframe preview
  syncDraft(false);
  render();
})();
