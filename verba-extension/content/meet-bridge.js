/* Verba — Optional Google Meet Bridge & Draggable Status Pill */
(function () {
  if (window.__verbaMeetLoaded) return;
  window.__verbaMeetLoaded = true;

  let active = false;
  let mode = 'mic';
  let count = 0;

  // ── Floating minimal pill (corner status badge, opens Side Panel on click) ──
  const pill = document.createElement('button');
  pill.id = 'verba-meet-pill';
  pill.type = 'button';
  pill.setAttribute('aria-label', 'Open Verba Side Panel');
  pill.innerHTML = `
    <span class="verba-dot"></span>
    <span class="verba-mark">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <line x1="6" y1="9" x2="6" y2="15"/>
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="18" y1="8" x2="18" y2="16"/>
      </svg>
    </span>
    <span class="verba-count" hidden>0</span>
  `;

  function updatePill() {
    pill.classList.toggle('is-active', active);
    const badge = pill.querySelector('.verba-count');
    if (count > 0) {
      badge.hidden = false;
      badge.textContent = count > 99 ? '99+' : String(count);
    } else {
      badge.hidden = true;
    }
    pill.title = active
      ? `Verba listening (${mode.toUpperCase()}) · ${count} tips`
      : 'Open Verba Side Panel';
  }

  // Draggable vertically/horizontally without triggering click on drag
  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let origRight = 18;
  let origBottom = 86;

  pill.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    const rect = pill.getBoundingClientRect();
    origRight = window.innerWidth - rect.right;
    origBottom = window.innerHeight - rect.bottom;
    pill.setPointerCapture(e.pointerId);
  });

  pill.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    const nextRight = Math.max(8, Math.min(window.innerWidth - 70, origRight - dx));
    const nextBottom = Math.max(12, Math.min(window.innerHeight - 50, origBottom - dy));
    pill.style.right = `${nextRight}px`;
    pill.style.bottom = `${nextBottom}px`;
  });

  pill.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    if (!moved) {
      chrome.runtime.sendMessage({ type: 'VERBA_OPEN_PANEL' }).catch(() => {});
    }
  });

  document.body.appendChild(pill);

  // Sync initial status from service worker
  chrome.runtime.sendMessage({ type: 'VERBA_GET_STATUS' }, (res) => {
    if (chrome.runtime.lastError || !res) return;
    active = !!res.active;
    mode = res.mode || 'mic';
    count = Number(res.count || 0);
    updatePill();
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'VERBA_STATUS_UPDATE') return;
    active = !!msg.active;
    mode = msg.mode || 'mic';
    count = Number(msg.count || 0);
    updatePill();
  });

  // ── Optional Meet "You" caption observer ──
  // Relays spoken lines only when Meet captions are turned ON and user selected Meet mode.
  let lastSentByKey = new Map();
  let debounceTimer = null;
  let pendingCaption = null;

  function findSelfCaptions() {
    // Google Meet renders caption blocks with speaker name + text inside aria-live regions
    const regions = document.querySelectorAll('[aria-live="polite"], .a4cQT, .TBMuR, [jsname="tgaKEf"]');
    const candidates = [];

    for (const region of regions) {
      // Look for speaker blocks where speaker label equals "You"
      const blocks = region.querySelectorAll('.nMcdL, .TBMuR, div');
      for (const el of blocks) {
        if (el.children.length < 1 || el.children.length > 4) continue;
        const txt = (el.innerText || '').trim();
        if (!txt || txt.length > 420) continue;
        const lines = txt.split('\n').map((s) => s.trim()).filter(Boolean);
        if (lines.length >= 2) {
          const speaker = lines[0];
          if (/^(you|me)$/i.test(speaker)) {
            const spoken = lines.slice(1).join(' ').trim();
            if (spoken.length >= 4) candidates.push(spoken);
          }
        }
      }
    }

    return candidates.length ? candidates[candidates.length - 1] : '';
  }

  function scheduleEmit(text) {
    if (!text) return;
    const prev = lastSentByKey.get('latest') || '';
    if (text === prev) return;
    pendingCaption = text;

    // Emit interim immediately
    chrome.runtime.sendMessage({
      type: 'VERBA_MEET_CAPTION',
      text,
      isFinal: false
    }).catch(() => {});

    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (!pendingCaption) return;
      const finalTxt = pendingCaption;
      pendingCaption = null;
      lastSentByKey.set('latest', finalTxt);
      chrome.runtime.sendMessage({
        type: 'VERBA_MEET_CAPTION',
        text: finalTxt,
        isFinal: true
      }).catch(() => {});
    }, 1500);
  }

  const observer = new MutationObserver(() => {
    if (!active || mode !== 'meet') return;
    const caption = findSelfCaptions();
    if (caption) scheduleEmit(caption);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });
})();
