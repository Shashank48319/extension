/* Verba — Google Meet Bridge (Meeting Context, Multi-Speaker Captions & Draggable Pill) */
(function () {
  if (window.__verbaMeetLoaded) return;
  window.__verbaMeetLoaded = true;

  let active = false;
  let mode = 'mic';
  let count = 0;
  let autoMeet = true;
  let inMeetToast = true;
  let autoCC = true;
  let autoCCAttemptedForCode = '';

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

  // Draggable without triggering click on drag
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

  // ── In-Meet Live Correction Toast (shows corrections right inside Google Meet) ──
  const toast = document.createElement('div');
  toast.id = 'verba-meet-toast';
  toast.hidden = true;
  toast.innerHTML = `
    <div class="verba-t-head">
      <span class="verba-t-tag">Verba</span>
      <button type="button" class="verba-t-close" aria-label="Dismiss">&times;</button>
    </div>
    <div class="verba-t-diff">
      <span class="verba-t-old"></span>
      <span class="verba-t-arrow">→</span>
      <span class="verba-t-new"></span>
    </div>
    <div class="verba-t-note"></div>
  `;
  let toastTimer = null;

  toast.querySelector('.verba-t-close').addEventListener('click', (e) => {
    e.stopPropagation();
    toast.hidden = true;
    clearTimeout(toastTimer);
  });

  toast.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'VERBA_OPEN_PANEL' }).catch(() => {});
  });

  document.body.appendChild(toast);

  function showCorrectionToast(card) {
    if (!inMeetToast || !card || !card.original) return;
    toast.className = `cat-${card.category || 'grammar'}`;
    toast.querySelector('.verba-t-tag').textContent = card.tag || card.category || 'Tip';
    toast.querySelector('.verba-t-old').textContent = card.original;
    toast.querySelector('.verba-t-new').textContent = card.replacement || '(remove)';
    const noteEl = toast.querySelector('.verba-t-note');
    if (card.note) {
      noteEl.textContent = card.note;
      noteEl.hidden = false;
    } else {
      noteEl.hidden = true;
    }
    toast.hidden = false;
    // Sync toast position right above the draggable pill
    const pillBottom = parseFloat(pill.style.bottom || '86');
    const pillRight = parseFloat(pill.style.right || '18');
    toast.style.bottom = `${pillBottom + 42}px`;
    toast.style.right = `${pillRight}px`;

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 6000);
  }

  // Sync initial status from service worker
  chrome.runtime.sendMessage({ type: 'VERBA_GET_STATUS' }, (res) => {
    if (chrome.runtime.lastError || !res) return;
    active = !!res.active;
    mode = res.mode || 'mic';
    count = Number(res.count || 0);
    autoMeet = res.autoMeet !== false;
    inMeetToast = res.inMeetToast !== false;
    autoCC = res.autoCC !== false;
    updatePill();
  });

  // ── Meeting Metadata Readers ──
  function getMeetingCode() {
    const m = location.pathname.match(/\/([a-z]{3}-[a-z]{4}-[a-z]{3})(?:$|[/?#])/i);
    return m ? m[1].toLowerCase() : '';
  }

  function getMeetingTitle(code) {
    const attrEl = document.querySelector('[data-meeting-title]');
    const attrTitle = attrEl?.getAttribute('data-meeting-title')?.trim();
    if (attrTitle && !/^meet$/i.test(attrTitle)) return attrTitle;

    const raw = (document.title || '').trim();
    const cleaned = raw
      .replace(/^Meet\s*[\u2013\u2014-]\s*/i, '')
      .replace(/\s*[\u2013\u2014-]\s*Google Meet$/i, '')
      .trim();

    if (cleaned && cleaned !== 'Google Meet' && cleaned.toLowerCase() !== code) {
      return cleaned;
    }
    return code ? `Meeting ${code}` : 'Google Meet';
  }

  function findCaptionsButton() {
    const candidates = document.querySelectorAll('button[aria-label], [role="button"][aria-label]');
    for (const btn of candidates) {
      const label = (btn.getAttribute('aria-label') || '').trim();
      if (/turn (on|off) captions/i.test(label) || /^captions(\s*\(|$)/i.test(label)) {
        return btn;
      }
    }
    return null;
  }

  function isCaptionsOn() {
    const btn = findCaptionsButton();
    if (btn) {
      const pressed = btn.getAttribute('aria-pressed');
      if (pressed === 'true') return true;
      const label = (btn.getAttribute('aria-label') || '').trim();
      if (/turn off captions/i.test(label)) return true;
      if (pressed === 'false' || /turn on captions/i.test(label)) return false;
    }
    // Fallback: check if live caption container has content
    const region = document.querySelector('[role="region"][aria-label*="caption" i], .a4cQT');
    return Boolean(region && (region.innerText || '').trim().length > 0);
  }

  function isInCall() {
    const leaveBtn = document.querySelector(
      'button[aria-label*="Leave call" i], [data-tooltip*="Leave call" i]'
    );
    if (leaveBtn) return true;
    const code = getMeetingCode();
    if (code && document.querySelector('[data-participant-id], [data-self-name]')) {
      return true;
    }
    return false;
  }

  function cleanPersonName(raw) {
    return String(raw || '')
      .replace(/\s*\(You\)\s*$/i, '')
      .replace(/\s*\(Presenting\)\s*$/i, '')
      .replace(/\s*\(Host\)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const NOISE_LABELS = /^(you|me|more options|more actions|mute|unmute|pin|unpin|remove|turn off microphone|turn on microphone|presenting|meeting host|host|devices|frame|background|effects|hide|show|minimize|close|hand raised|raise hand|reactions|captions|people|chat|activities|call ended|leave call|rejoin|return to home screen)$/i;

  function detectSelfName() {
    const selfNode = document.querySelector('[data-self-name]');
    if (selfNode) {
      const n = cleanPersonName(selfNode.getAttribute('data-self-name'));
      if (n && !/^(you|me)$/i.test(n)) return n;
    }
    // Check participant list for "(You)"
    const items = document.querySelectorAll('[role="listitem"]');
    for (const item of items) {
      const lines = (item.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean);
      for (const line of lines) {
        if (/\(you\)$/i.test(line)) {
          const n = cleanPersonName(line);
          if (n) return n;
        }
      }
    }
    return '';
  }

  function getParticipants(selfName) {
    const seen = new Set();
    const list = [];

    function push(rawName, forceSelf = false) {
      const raw = String(rawName || '').trim();
      if (!raw || raw.length > 64) return;
      const markedSelf = forceSelf || /\(you\)$/i.test(raw) || /^(you|me)$/i.test(raw);
      const cleaned = cleanPersonName(raw);
      const name = markedSelf ? (selfName || 'You') : cleaned;
      if (!name || NOISE_LABELS.test(cleaned) && !markedSelf) return;
      if (/[:;]/.test(name) && name.length > 28) return;

      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);

      const isSelf =
        markedSelf ||
        (selfName && key === selfName.toLowerCase());
      list.push({ name, isSelf: Boolean(isSelf) });
    }

    // 1. Explicit self-name attributes
    document.querySelectorAll('[data-self-name]').forEach((el) => {
      const v = el.getAttribute('data-self-name');
      if (v) push(v, true);
    });

    // 2. Participant tiles in the call grid
    document.querySelectorAll('[data-participant-id]').forEach((tile) => {
      const selfLabel = tile.querySelector('[data-self-name]');
      if (selfLabel) {
        push(selfLabel.getAttribute('data-self-name') || selfLabel.textContent, true);
        return;
      }
      const aria = tile.getAttribute('aria-label');
      if (aria && aria.length < 60 && !/video|presentation|screen/i.test(aria)) {
        push(aria);
      }
      const nameEl = tile.querySelector('.zWGUib, .cS7aqe, .ZjFb7c, [data-tooltip]');
      if (nameEl) {
        const txt = (nameEl.textContent || nameEl.getAttribute('data-tooltip') || '').trim();
        if (txt && txt.split('\n').length === 1) push(txt);
      }
    });

    // 3. People panel roster (if open)
    const peopleItems = document.querySelectorAll('[aria-label*="Participants" i] [role="listitem"], [data-panel-id="1"] [role="listitem"]');
    peopleItems.forEach((item) => {
      const firstLine = (item.innerText || '')
        .split('\n')
        .map((s) => s.trim())
        .find(Boolean);
      if (firstLine) push(firstLine);
    });

    // Ensure "You" appears first when in call
    list.sort((a, b) => Number(b.isSelf) - Number(a.isSelf) || a.name.localeCompare(b.name));

    // Read numeric participant count badge if available (e.g. when grid only shows a subset)
    let badgeCount = list.length;
    const peopleBtn = document.querySelector('button[aria-label*="People" i], button[aria-label*="Show everyone" i]');
    if (peopleBtn) {
      const m = (peopleBtn.innerText || peopleBtn.getAttribute('aria-label') || '').match(/\d+/);
      if (m) badgeCount = Math.max(badgeCount, Number(m[0]));
    }

    return { list, total: badgeCount };
  }

  function buildSnapshot() {
    const code = getMeetingCode();
    const inCall = isInCall();
    const selfName = detectSelfName();
    const { list, total } = inCall ? getParticipants(selfName) : { list: [], total: 0 };
    return {
      url: location.href,
      code,
      title: getMeetingTitle(code),
      inCall,
      captionsOn: isCaptionsOn(),
      selfName,
      participants: list,
      participantCount: total,
      ts: Date.now()
    };
  }

  let lastSnapshotSig = '';
  function emitSnapshot(force = false) {
    const snap = buildSnapshot();
    const sig = JSON.stringify({
      c: snap.code,
      t: snap.title,
      i: snap.inCall,
      cc: snap.captionsOn,
      n: snap.participantCount,
      p: snap.participants.map((x) => `${x.name}:${x.isSelf ? 1 : 0}`)
    });
    if (!force && sig === lastSnapshotSig) return snap;
    lastSnapshotSig = sig;
    chrome.runtime.sendMessage({
      type: 'VERBA_MEET_SNAPSHOT',
      snapshot: snap
    }).catch(() => {});
    return snap;
  }

  function isSpeakerSelf(speaker, selfName) {
    const s = cleanPersonName(speaker);
    if (!s) return false;
    if (/^(you|me)$/i.test(s) || /\(you\)$/i.test(String(speaker || '').trim())) return true;
    if (selfName && s.toLowerCase() === selfName.toLowerCase()) return true;
    return false;
  }

  // ── Multi-Speaker Caption Parser ──
  function getCaptionRegions() {
    const set = new Set();
    const selectors = [
      '[role="region"][aria-label*="caption" i]',
      '.a4cQT',
      '.iOzk7',
      '[jsname="YSxPC"]'
    ];
    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach((el) => set.add(el));
    }
    if (!set.size) {
      document.querySelectorAll('[aria-live="polite"]').forEach((el) => {
        const txt = (el.innerText || '').trim();
        if (txt.length > 0 && txt.length < 3000) set.add(el);
      });
    }
    return [...set];
  }

  function extractCaptionEntries(selfName) {
    const entries = [];
    const seenTexts = new Set();
    const regions = getCaptionRegions();

    for (const region of regions) {
      // Modern Meet caption block classes (speaker header + text container)
      const blocks = region.querySelectorAll('.nMcdL, .TBMuR, [jsname="dTKtvb"]');
      const candidates = blocks.length ? [...blocks] : [...region.children];

      candidates.forEach((block, idx) => {
        // Explicit speaker + text sub-elements if present
        const speakerEl = block.querySelector('.NWpY1d, .KcIKyf, .jxFHg, [class*="speaker" i]');
        const textEl = block.querySelector('.ygicle, .VbkSUe, .BH1D5b, [jsname="tgaKEf"]');

        let speaker = '';
        let text = '';

        if (speakerEl && textEl && speakerEl !== textEl) {
          speaker = (speakerEl.innerText || '').trim();
          text = (textEl.innerText || '').replace(/\s+/g, ' ').trim();
        } else {
          const raw = (block.innerText || '').trim();
          if (!raw || raw.length > 900) return;
          const lines = raw.split('\n').map((s) => s.trim()).filter(Boolean);
          if (lines.length < 2) return;
          const first = lines[0];
          // Avoid treating captions UI controls as speaker names
          if (first.length > 52 || NOISE_LABELS.test(first) && !/^(you|me)$/i.test(first)) return;
          speaker = first;
          text = lines.slice(1).join(' ').replace(/\s+/g, ' ').trim();
        }

        if (!speaker || !text || text.length < 2) return;
        // Skip duplicate DOM wrappers capturing the same line
        const dedupeKey = `${speaker.toLowerCase()}::${text}`;
        if (seenTexts.has(dedupeKey)) return;
        seenTexts.add(dedupeKey);

        const isSelf = isSpeakerSelf(speaker, selfName);
        const displaySpeaker = isSelf ? 'You' : cleanPersonName(speaker);

        // Give each rendered block a stable identity key during its lifetime
        if (!block.dataset.verbaSlot) {
          block.dataset.verbaSlot = `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}-${idx}`;
        }

        entries.push({
          key: block.dataset.verbaSlot,
          speaker: displaySpeaker || speaker,
          isSelf,
          text
        });
      });
    }

    return entries;
  }

  // Track active caption slots so multiple speakers stream cleanly without dropping lines
  const slotState = new Map(); // key -> { speaker, isSelf, text, finalizedText, timer }

  function emitCaption(entry, isFinal) {
    chrome.runtime.sendMessage({
      type: 'VERBA_MEET_CAPTION',
      key: entry.key,
      speaker: entry.speaker,
      isSelf: entry.isSelf,
      text: entry.text,
      isFinal,
      ts: Date.now()
    }).catch(() => {});
  }

  function finalizeSlot(key) {
    const st = slotState.get(key);
    if (!st) return;
    clearTimeout(st.timer);
    st.timer = null;
    if (st.text && st.text !== st.finalizedText) {
      st.finalizedText = st.text;
      emitCaption(st, true);
    }
  }

  function shouldWatchCaptions() {
    return (active && mode === 'meet') || (autoMeet && isInCall());
  }

  function maybeAutoEnableCC(snap) {
    if (!autoCC || !snap || !snap.inCall || snap.captionsOn) return;
    const callKey = snap.code || location.pathname;
    if (autoCCAttemptedForCode === callKey) return;
    const btn = findCaptionsButton();
    if (!btn) return;
    autoCCAttemptedForCode = callKey;
    btn.click();
    setTimeout(() => emitSnapshot(true), 500);
    setTimeout(() => emitSnapshot(true), 1300);
  }

  function processMeetCaptions() {
    if (!shouldWatchCaptions()) return;
    const selfName = detectSelfName();
    const entries = extractCaptionEntries(selfName);
    const liveKeys = new Set();

    for (const entry of entries) {
      liveKeys.add(entry.key);
      const prev = slotState.get(entry.key);

      if (prev && prev.text === entry.text && prev.speaker === entry.speaker) {
        continue;
      }

      if (prev) {
        clearTimeout(prev.timer);
        // If speaker changed inside a recycled slot, finalize previous utterance first
        if (prev.speaker !== entry.speaker && prev.text !== prev.finalizedText) {
          prev.finalizedText = prev.text;
          emitCaption(prev, true);
        }
      }

      const next = {
        key: entry.key,
        speaker: entry.speaker,
        isSelf: entry.isSelf,
        text: entry.text,
        finalizedText: prev && prev.speaker === entry.speaker ? prev.finalizedText : '',
        timer: null
      };

      emitCaption(next, false);

      next.timer = setTimeout(() => finalizeSlot(entry.key), 1500);
      slotState.set(entry.key, next);
    }

    // Any slot that disappeared from DOM gets finalized immediately
    for (const [key] of slotState) {
      if (!liveKeys.has(key)) {
        finalizeSlot(key);
        slotState.delete(key);
      }
    }
  }

  // ── Runtime Message Listener ──
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return;

    switch (msg.type) {
      case 'VERBA_MEET_PING':
        sendResponse({ ok: true });
        break;

      case 'VERBA_STATUS_UPDATE':
        active = !!msg.active;
        mode = msg.mode || 'mic';
        count = Number(msg.count || 0);
        if (msg.autoMeet !== undefined) autoMeet = !!msg.autoMeet;
        if (msg.inMeetToast !== undefined) inMeetToast = !!msg.inMeetToast;
        if (msg.autoCC !== undefined) autoCC = !!msg.autoCC;
        updatePill();
        if (shouldWatchCaptions()) {
          const snap = emitSnapshot(true);
          maybeAutoEnableCC(snap);
          processMeetCaptions();
        }
        sendResponse({ ok: true });
        break;

      case 'VERBA_SHOW_CORRECTION':
        showCorrectionToast(msg.card);
        sendResponse({ ok: true });
        break;

      case 'VERBA_GET_MEET_SNAPSHOT':
        sendResponse(emitSnapshot(true));
        break;

      case 'VERBA_ENABLE_CAPTIONS': {
        const btn = findCaptionsButton();
        if (!btn) {
          sendResponse({ ok: false, reason: 'cc_button_not_found' });
          break;
        }
        if (!isCaptionsOn()) {
          btn.click();
          setTimeout(() => emitSnapshot(true), 450);
          setTimeout(() => emitSnapshot(true), 1200);
          sendResponse({ ok: true, toggled: true, captionsOn: true });
        } else {
          sendResponse({ ok: true, toggled: false, captionsOn: true });
        }
        break;
      }

      default:
        break;
    }
  });

  // ── Observers ──
  let captionRaf = false;
  const observer = new MutationObserver(() => {
    if (!shouldWatchCaptions()) return;
    if (captionRaf) return;
    captionRaf = true;
    requestAnimationFrame(() => {
      captionRaf = false;
      processMeetCaptions();
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });

  // Lightweight periodic snapshot sync + auto-CC when joining a call
  setInterval(() => {
    if (mode === 'meet' || autoMeet || isInCall()) {
      const snap = emitSnapshot(false);
      maybeAutoEnableCC(snap);
    }
  }, 2500);

  // Send initial snapshot shortly after load
  setTimeout(() => {
    const snap = emitSnapshot(true);
    maybeAutoEnableCC(snap);
  }, 700);
})();
