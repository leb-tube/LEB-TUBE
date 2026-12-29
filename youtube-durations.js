// youtube-durations.js
(function () {
  const _cache = new Map();
  let _started = false;

  function getCachedDuration(id) {
    if (_cache.has(id)) return _cache.get(id);
    try {
      const all = JSON.parse(localStorage.getItem('ytDurations') || '{}');
      if (all[id]) { _cache.set(id, all[id]); return all[id]; }
    } catch (_) {}
    return null;
  }

  function setCachedDuration(id, v) {
    _cache.set(id, v);
    try {
      const all = JSON.parse(localStorage.getItem('ytDurations') || '{}');
      all[id] = v;
      localStorage.setItem('ytDurations', JSON.stringify(all));
    } catch (_) {}
  }

  function getYoutubeId(card) {
    return card.dataset.youtubeId || card.dataset.videoId || null;
  }

  function setCardDuration(card, fmt) {
    const el = card.querySelector('.suggested-duration');
    if (!el || el.textContent.trim() === fmt) return;
    el.textContent = fmt;
    el.dataset.durationLoaded = '1';
  }

  async function readOne(card) {
    const id = getYoutubeId(card);
    if (!id || card.dataset.durationReaderAttached === '1') return null;

    const cached = getCachedDuration(id);
    if (cached) {
      setCardDuration(card, cached);
      card.dataset.durationReaderAttached = '1';
      return { id, formatted: cached, fromCache: true };
    }

    card.dataset.durationReaderAttached = '1';
    let host = null, player = null, timer = null;

    try {
      await ensureYTDurationAPI();
      host = document.createElement('div');
      host.style.cssText =
        'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;left:-9999px;';
      card.appendChild(host);

      return await new Promise((resolve) => {
        let attempts = 0, done = false;
        const cleanup = () => {
          if (timer) { clearInterval(timer); timer = null; }
          try { player?.destroy?.(); } catch (_) {}
          try { host?.remove?.(); } catch (_) {}
        };
        const finish = (s) => {
          if (done) return;
          done = true;
          const fmt = formatYTCardDuration(s);
          setCachedDuration(id, fmt);
          setCardDuration(card, fmt);
          cleanup();
          resolve({ id, seconds: s, formatted: fmt });
        };
        const poll = () => {
          if (done) return;
          try { const s = player?.getDuration?.() ?? 0; if (s > 0) return finish(s); } catch (_) {}
          if (++attempts >= 60) { done = true; cleanup(); resolve(null); }
        };
        player = new YT.Player(host, {
          videoId: id,
          playerVars: { autoplay: 0, controls: 0, mute: 1, rel: 0, modestbranding: 1 },
          events: {
            onReady: () => { poll(); if (!done) timer = setInterval(poll, 500); },
            onStateChange: (e) => { try { const s = e.target.getDuration(); if (s > 0) finish(s); } catch (_) {} },
            onError: () => { done = true; cleanup(); resolve(null); },
          },
        });
      });
    } catch (err) {
      try { player?.destroy?.(); } catch (_) {}
      try { host?.remove?.(); } catch (_) {}
      try { delete card.dataset.durationReaderAttached; } catch (_) {}
      return null;
    }
  }

  async function mapWithConcurrency(items, limit, worker) {
    const results = new Array(items.length);
    let i = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) { const idx = i++; results[idx] = await worker(items[idx], idx); }
    });
    await Promise.all(runners);
    return results;
  }

  function hydrate(root = document) {
    root.querySelectorAll('.suggested-video').forEach(card => {
      const id = getYoutubeId(card);
      const c = id && getCachedDuration(id);
      if (c) { setCardDuration(card, c); card.dataset.durationReaderAttached = '1'; }
    });
  }

  async function readAll({ concurrency = 3, root = document } = {}) {
    hydrate(root);
    const cards = [...root.querySelectorAll('.suggested-video')]
      .filter(c => getYoutubeId(c) && c.dataset.durationReaderAttached !== '1');
    await mapWithConcurrency(cards, concurrency, readOne);
  }

  function auto({ root = document.body } = {}) {
    if (_started) return;
    _started = true;
    readAll({ root });

    let pending = new Set(), scheduled = false;
    const flush = () => {
      scheduled = false;
      const cards = [...pending].filter(c => c.isConnected && c.dataset.durationReaderAttached !== '1');
      pending.clear();
      if (!cards.length) return;
      hydrate(root);
      const need = cards.filter(c => c.dataset.durationReaderAttached !== '1');
      if (need.length) mapWithConcurrency(need, 3, readOne);
    };
    const mo = new MutationObserver(muts => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches?.('.suggested-video')) pending.add(n);
        n.querySelectorAll?.('.suggested-video').forEach(c => pending.add(c));
      }
      if (!scheduled) { scheduled = true; setTimeout(flush, 300); }
    });
    mo.observe(root, { childList: true, subtree: true });
  }

  window.YTDurations = { readAll, auto, hydrate, getCachedDuration, setCachedDuration };
})();