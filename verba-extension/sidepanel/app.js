// Verba Side Panel Controller
(function () {
  const I = window.VerbaIcons;
  const Analyzer = window.VerbaAnalyzer;

  const DEFAULT_SETTINGS = {
    theme: 'light',
    accent: 'en-US',
    grammar: true,
    outdated: true,
    vocab: true,
    style: true,
    useLT: false,
    aiProvider: 'none',
    aiKey: '',
    ignore: ''
  };

  const state = {
    mode: 'mic', // 'mic' | 'meet' | 'text'
    tab: 'live', // 'live' | 'saved' | 'stats' | 'practice'
    filter: 'all',
    listening: false,
    elapsedSec: 0,
    wordsSpoken: 0,
    interimText: '',
    lastFinalText: '',
    sessionUtterance: '', // accumulates current speaking turn so pausing never loses speech
    liveCorrected: '',
    cards: [], // { uid, id, ruleId, category, tag, original, replacement, alts, note, sentence, corrected, source, ts, open }
    saved: [], // persisted bookmarked cards
    repeatMap: {}, // key: "old=>new" -> { original, replacement, count }
    settings: { ...DEFAULT_SETTINGS },
    demoIndex: 0,
    drillIndex: 0,
    drillRevealed: false
  };

  // Runtime handles
  let recognition = null;
  let audioCtx = null;
  let analyser = null;
  let micStream = null;
  let rafId = null;
  let timerId = null;
  let restartLock = false;
  let audioCaptureRetried = false;
  let toastTimer = null;
  let seenUtteranceHashes = new Set();

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const els = {
    themeBtn: $('themeBtn'),
    settingsBtn: $('settingsBtn'),
    settingsBackdrop: $('settingsBackdrop'),
    settingsSheet: $('settingsSheet'),
    settingsClose: $('settingsClose'),
    toggleBtn: $('toggleBtn'),
    statusDot: $('statusDot'),
    statusLabel: $('statusLabel'),
    timerText: $('timerText'),
    waveform: $('waveform'),
    accentBtn: $('accentBtn'),
    checkNowBtn: $('checkNowBtn'),
    clearLiveBtn: $('clearLiveBtn'),
    textDrawer: $('textDrawer'),
    textInput: $('textInput'),
    textCheckBtn: $('textCheckBtn'),
    liveTranscript: $('liveTranscript'),
    transcriptText: $('transcriptText'),
    transcriptCorrect: $('transcriptCorrect'),
    liveIssueBadge: $('liveIssueBadge'),
    cmpCheckBtn: $('cmpCheckBtn'),
    cmpClearBtn: $('cmpClearBtn'),
    cmpSpeakBtn: $('cmpSpeakBtn'),
    cmpCopyBtn: $('cmpCopyBtn'),
    banner: $('banner'),
    bannerText: $('bannerText'),
    bannerAction: $('bannerAction'),
    liveEmpty: $('liveEmpty'),
    emptyStartBtn: $('emptyStartBtn'),
    demoBtn: $('demoBtn'),
    cardsList: $('cardsList'),
    savedSearch: $('savedSearch'),
    searchIcon: $('searchIcon'),
    exportBtn: $('exportBtn'),
    clearSavedBtn: $('clearSavedBtn'),
    savedList: $('savedList'),
    savedEmpty: $('savedEmpty'),
    dockSavedBadge: $('dockSavedBadge'),
    scoreArc: $('scoreArc'),
    scoreNum: $('scoreNum'),
    kpiWords: $('kpiWords'),
    kpiIssues: $('kpiIssues'),
    kpiSaved: $('kpiSaved'),
    topRepeats: $('topRepeats'),
    practiceStage: $('practiceStage'),
    toast: $('toast')
  };

  // ── Hydrate static icons ──
  function mountIcons() {
    document.querySelector('[data-mode="mic"]').innerHTML = I.mic;
    document.querySelector('[data-mode="meet"]').innerHTML = I.video;
    document.querySelector('[data-mode="text"]').innerHTML = I.type;
    els.settingsBtn.innerHTML = I.settings;
    els.settingsClose.innerHTML = I.x;
    els.checkNowBtn.querySelector('.check-pill-ico').innerHTML = I.check;
    els.cmpCheckBtn.innerHTML = I.check;
    els.cmpClearBtn.innerHTML = I.x;
    els.cmpSpeakBtn.innerHTML = I.volume;
    els.cmpCopyBtn.innerHTML = I.copy;
    els.clearLiveBtn.innerHTML = I.trash;
    els.textCheckBtn.innerHTML = I.send;
    els.searchIcon.innerHTML = I.search;
    els.exportBtn.innerHTML = I.download;
    els.clearSavedBtn.innerHTML = I.trash;
    els.emptyStartBtn.innerHTML = `${I.mic}<span>Start</span>`;
    els.demoBtn.innerHTML = `${I.zap}<span>Demo</span>`;
    els.toggleBtn.querySelector('.power-icon').innerHTML = I.mic;
    document.querySelectorAll('.dock-ico').forEach((el) => {
      const key = el.getAttribute('data-ico');
      if (I[key]) el.innerHTML = I[key];
    });
    updateThemeIcon();
  }

  function updateThemeIcon() {
    els.themeBtn.innerHTML = state.settings.theme === 'dark' ? I.sun : I.moon;
  }

  // ── Persistence ──
  function loadStorage() {
    return new Promise((resolve) => {
      if (!chrome?.storage?.local) return resolve();
      chrome.storage.local.get(['verba_settings', 'verba_saved', 'verba_repeats'], (res) => {
        if (res.verba_settings) {
          state.settings = { ...DEFAULT_SETTINGS, ...res.verba_settings };
        }
        if (Array.isArray(res.verba_saved)) state.saved = res.verba_saved;
        if (res.verba_repeats && typeof res.verba_repeats === 'object') {
          state.repeatMap = res.verba_repeats;
        }
        resolve();
      });
    });
  }

  function saveSettings() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.set({ verba_settings: state.settings });
  }

  function saveBookmarks() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.set({ verba_saved: state.saved });
  }

  function saveRepeats() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.set({ verba_repeats: state.repeatMap });
  }

  function syncPanelStatus() {
    try {
      chrome.runtime.sendMessage({
        type: 'VERBA_PANEL_STATE',
        active: state.listening,
        mode: state.mode,
        count: state.cards.length
      });
    } catch (_) {}
  }

  // ── UI Helpers ──
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 1500);
  }

  function showBanner(text, actionLabel, onAction) {
    els.bannerText.textContent = text;
    if (actionLabel && onAction) {
      els.bannerAction.hidden = false;
      els.bannerAction.textContent = actionLabel;
      els.bannerAction.onclick = onAction;
    } else {
      els.bannerAction.hidden = true;
    }
    els.banner.hidden = false;
  }

  function hideBanner() {
    els.banner.hidden = true;
  }

  function fmtTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function fmtClock(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function speakText(text) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = state.settings.accent;
    u.rate = 0.94;
    window.speechSynthesis.speak(u);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    updateThemeIcon();
  }

  function syncSettingsUI() {
    $('opt-grammar').checked = state.settings.grammar;
    $('opt-outdated').checked = state.settings.outdated;
    $('opt-vocab').checked = state.settings.vocab;
    $('opt-style').checked = state.settings.style;
    $('opt-lt').checked = state.settings.useLT;
    $('opt-ai-provider').value = state.settings.aiProvider;
    $('opt-ai-key').value = state.settings.aiKey;
    $('opt-ignore').value = state.settings.ignore;
    $('aiKeyWrap').hidden = state.settings.aiProvider === 'none';
    els.accentBtn.textContent = state.settings.accent === 'en-GB' ? 'UK' : 'US';
  }

  function getAnalyzerOpts() {
    return {
      grammar: state.settings.grammar,
      outdated: state.settings.outdated,
      vocab: state.settings.vocab,
      style: state.settings.style,
      accent: state.settings.accent,
      aiProvider: state.settings.aiProvider,
      aiKey: state.settings.aiKey,
      ignore: state.settings.ignore
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    };
  }

  // ── Live Waveform Metering ──
  async function startWaveform(stream) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const bars = [...els.waveform.querySelectorAll('span')];
      const data = new Uint8Array(analyser.frequencyBinCount);
      els.waveform.classList.add('is-live');

      const tick = () => {
        if (!analyser) return;
        analyser.getByteFrequencyData(data);
        bars.forEach((bar, i) => {
          const val = data[i * 2 + 1] || 0;
          const h = 3 + Math.min(9, Math.round((val / 255) * 11));
          bar.style.height = `${h}px`;
        });
        rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch (_) {}
  }

  function stopWaveform() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    analyser = null;
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    els.waveform.classList.remove('is-live');
    els.waveform.querySelectorAll('span').forEach((bar) => {
      bar.style.height = '3px';
    });
  }

  // ── Capture Start / Stop ──
  function setCaptureVisual(live, label, isErr) {
    state.listening = live;
    els.toggleBtn.classList.toggle('is-live', live);
    els.toggleBtn.querySelector('.power-icon').innerHTML = live ? I.stop : I.mic;
    els.toggleBtn.setAttribute('aria-label', live ? 'Stop listening' : 'Start listening');
    els.statusDot.classList.toggle('is-live', live && !isErr);
    els.statusDot.classList.toggle('is-err', !!isErr);
    els.statusLabel.textContent = label || (live ? 'Listening' : 'Ready');
    syncPanelStatus();
  }

  function startTimer() {
    stopTimer();
    timerId = setInterval(() => {
      state.elapsedSec++;
      els.timerText.textContent = fmtTimer(state.elapsedSec);
    }, 1000);
  }

  function stopTimer() {
    if (timerId) clearInterval(timerId);
    timerId = null;
  }

  function openMicPermissionTab() {
    const url = chrome.runtime.getURL('mic-permission.html');
    chrome.tabs.create({ url });
  }

  async function startMicCapture(skipWaveform) {
    hideBanner();
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setCaptureVisual(false, 'No Speech API', true);
      showBanner('Switch to Text mode or Chrome browser');
      return;
    }

    if (!skipWaveform) {
      audioCaptureRetried = false;
      state.sessionUtterance = '';
      state.interimText = '';
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        startWaveform(micStream);
      } catch (err) {
        setCaptureVisual(false, 'Mic blocked', true);
        showBanner('Allow microphone once', 'Allow', openMicPermissionTab);
        return;
      }
    }

    recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = state.settings.accent;

    recognition.onstart = () => {
      setCaptureVisual(true, 'Listening');
      startTimer();
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = (res[0]?.transcript || '').trim();
        if (!transcript) continue;
        if (res.isFinal) {
          state.interimText = '';
          state.lastFinalText = transcript;
          state.sessionUtterance = state.sessionUtterance
            ? `${state.sessionUtterance} ${transcript}`
            : transcript;
          // Keep display buffer snappy (last ~240 chars)
          if (state.sessionUtterance.length > 260) {
            state.sessionUtterance = transcript;
          }
          processUtterance(transcript, true);
        } else {
          interim += (interim ? ' ' : '') + transcript;
        }
      }

      if (interim) {
        state.interimText = interim;
      }
      const liveDisplay = [state.sessionUtterance, state.interimText].filter(Boolean).join(' ').trim();
      if (liveDisplay) {
        renderLiveTranscript(liveDisplay);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        stopCapture();
        setCaptureVisual(false, 'Mic blocked', true);
        showBanner('Allow microphone once', 'Allow', openMicPermissionTab);
      } else if (event.error === 'audio-capture' && !audioCaptureRetried && micStream) {
        // On some Windows headsets, holding getUserMedia locks SpeechRecognition out.
        audioCaptureRetried = true;
        stopWaveform();
        if (recognition) {
          try { recognition.stop(); } catch (_) {}
        }
        setTimeout(() => {
          if (state.mode === 'mic') startMicCapture(true);
        }, 200);
      } else if (event.error === 'network') {
        showBanner('Speech needs internet — try Text mode or check connection');
        els.statusLabel.textContent = 'Network issue';
      } else if (event.error === 'no-speech' || event.error === 'aborted') {
        // benign — let onend auto-restart smoothly
      } else {
        els.statusLabel.textContent = event.error;
      }
    };

    recognition.onend = () => {
      if (state.listening && state.mode === 'mic' && !restartLock) {
        restartLock = true;
        setTimeout(() => {
          restartLock = false;
          if (state.listening && state.mode === 'mic' && recognition) {
            try {
              recognition.start();
            } catch (_) {}
          }
        }, 160);
      }
    };

    try {
      recognition.start();
    } catch (_) {}
  }

  function startMeetCapture() {
    hideBanner();
    setCaptureVisual(true, 'Meet sync');
    startTimer();
    showBanner('Turn on CC (Captions) in Google Meet');
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const url = tabs?.[0]?.url || '';
      if (!url.includes('meet.google.com')) {
        showBanner('Open a Google Meet tab with CC on');
      }
    });
  }

  function flushPendingSpeech() {
    const pending = (state.interimText || '').trim();
    if (pending) {
      state.lastFinalText = pending;
      state.sessionUtterance = state.sessionUtterance
        ? `${state.sessionUtterance} ${pending}`
        : pending;
      state.interimText = '';
      processUtterance(pending, true);
    } else if (state.lastFinalText) {
      renderLiveTranscript(state.sessionUtterance || state.lastFinalText);
    }
  }

  function stopCapture() {
    // Capture & analyze any unfinalized interim speech BEFORE tearing down recognition!
    const hadInterim = Boolean((state.interimText || '').trim());
    flushPendingSpeech();

    state.listening = false;
    stopTimer();
    if (recognition) {
      const r = recognition;
      recognition = null;
      r.onend = null;
      try { r.stop(); } catch (_) {}
    }
    stopWaveform();
    setCaptureVisual(false, hadInterim ? 'Checked' : 'Ready');
    if (state.mode !== 'meet') hideBanner();
  }

  function checkCurrentSpeechNow() {
    const candidate = [state.sessionUtterance, state.interimText].filter(Boolean).join(' ').trim()
      || (state.lastFinalText || '').trim();
    if (!candidate) {
      showToast('Speak first');
      return;
    }
    // Allow manual re-check even if seen previously
    seenUtteranceHashes.delete(candidate.toLowerCase().slice(0, 180));
    state.lastFinalText = candidate;
    state.interimText = '';
    processUtterance(candidate, true);
    if (state.tab !== 'live') switchTab('live');
    showToast('Checked');
  }

  function toggleCapture() {
    if (state.mode === 'text') {
      els.textInput.focus();
      return;
    }
    if (state.listening) {
      stopCapture();
    } else if (state.mode === 'meet') {
      startMeetCapture();
    } else {
      startMicCapture();
    }
  }

  // ── Mode Switching ──
  function setMode(nextMode) {
    if (state.mode === nextMode) return;
    if (state.listening) stopCapture();
    state.mode = nextMode;
    document.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === nextMode);
    });
    els.textDrawer.hidden = nextMode !== 'text';
    hideBanner();
    if (nextMode === 'text') {
      els.statusLabel.textContent = 'Text check';
      setTimeout(() => els.textInput.focus(), 40);
    } else if (nextMode === 'meet') {
      els.statusLabel.textContent = 'Meet ready';
      showBanner('Turn on CC in Google Meet');
    } else {
      els.statusLabel.textContent = 'Ready';
    }
    syncPanelStatus();
  }

  // ── Analysis Pipeline ──
  function buildCorrectedHtml(text, issues) {
    let html = '';
    let cursor = 0;
    for (const iss of issues) {
      if (iss.start < cursor) continue;
      html += escapeHtml(text.slice(cursor, iss.start));
      if (iss.replacement) {
        html += `<span class="fix-hl">${escapeHtml(iss.replacement)}</span>`;
      }
      cursor = iss.end;
    }
    html += escapeHtml(text.slice(cursor));
    return html.replace(/\s{2,}/g, ' ').trim();
  }

  function renderLiveTranscript(text) {
    const clean = (text || '').trim();
    els.checkNowBtn.disabled = !clean;

    if (!clean) {
      els.liveTranscript.hidden = true;
      state.liveCorrected = '';
      return;
    }

    const offline = Analyzer.analyzeOffline(clean, getAnalyzerOpts());
    state.liveCorrected = offline.corrected || clean;
    if (state.tab === 'live') {
      els.liveTranscript.hidden = !clean;
    } else {
      els.liveTranscript.hidden = true;
    }

    if (!offline.issues.length) {
      els.transcriptText.textContent = clean;
      els.liveIssueBadge.hidden = true;
      els.transcriptCorrect.innerHTML = `<span class="cmp-clean">✓</span> ${escapeHtml(clean)}`;
      return;
    }

    let html = '';
    let cursor = 0;
    for (const iss of offline.issues) {
      if (iss.start < cursor) continue;
      html += escapeHtml(clean.slice(cursor, iss.start));
      html += `<span class="hl hl-${iss.category}" data-jump="${escapeHtml(iss.id)}">${escapeHtml(clean.slice(iss.start, iss.end))}</span>`;
      cursor = iss.end;
    }
    html += escapeHtml(clean.slice(cursor));
    els.transcriptText.innerHTML = html;

    els.liveIssueBadge.hidden = false;
    els.liveIssueBadge.textContent = String(offline.issues.length);
    els.transcriptCorrect.innerHTML = buildCorrectedHtml(clean, offline.issues);

    els.transcriptText.querySelectorAll('.hl').forEach((span) => {
      span.addEventListener('click', () => {
        const key = span.dataset.jump;
        const target = els.cardsList.querySelector(`[data-rule-key="${CSS.escape(key)}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          target.classList.add('is-flash');
          setTimeout(() => target.classList.remove('is-flash'), 900);
        }
      });
    });
  }

  function addIssues(result, sentence) {
    if (!result || !result.issues || !result.issues.length) return;
    const now = Date.now();
    let added = 0;

    for (const iss of result.issues) {
      // Avoid duplicate cards for same sentence & same span
      const dupe = state.cards.some(
        (c) =>
          c.sentence === sentence &&
          c.original.toLowerCase() === iss.original.toLowerCase() &&
          c.replacement.toLowerCase() === iss.replacement.toLowerCase()
      );
      if (dupe) continue;

      const card = {
        uid: `${now}-${Math.random().toString(36).slice(2, 7)}`,
        id: iss.id,
        ruleId: iss.ruleId,
        category: iss.category,
        tag: iss.tag || iss.category,
        original: iss.original,
        replacement: iss.replacement,
        alts: iss.alts || [],
        note: iss.note || '',
        sentence,
        corrected: result.corrected || sentence,
        source: iss.source || 'offline',
        ts: now,
        open: false
      };

      state.cards.unshift(card);
      added++;

      // Track recurring mistakes
      const rKey = `${iss.original.toLowerCase()}=>${(iss.replacement || '').toLowerCase()}`;
      if (!state.repeatMap[rKey]) {
        state.repeatMap[rKey] = {
          original: iss.original.toLowerCase(),
          replacement: iss.replacement || '(remove)',
          count: 0
        };
      }
      state.repeatMap[rKey].count++;
    }

    if (added > 0) {
      saveRepeats();
      renderCounts();
      renderCards();
      renderStats();
      syncPanelStatus();
    }
  }

  async function processUtterance(text, isFinal) {
    const clean = (text || '').trim();
    if (!clean) return;
    renderLiveTranscript(clean);

    if (!isFinal) return;

    // Prevent double-processing exact same Meet caption bursts
    const hash = clean.toLowerCase().slice(0, 180);
    if (seenUtteranceHashes.has(hash) && state.mode === 'meet') return;
    seenUtteranceHashes.add(hash);
    if (seenUtteranceHashes.size > 40) {
      const first = seenUtteranceHashes.values().next().value;
      seenUtteranceHashes.delete(first);
    }

    state.wordsSpoken += clean.split(/\s+/).filter(Boolean).length;
    const opts = getAnalyzerOpts();

    // Tier 1: Instant Offline Check (<2ms)
    const offline = Analyzer.analyzeOffline(clean, opts);
    addIssues(offline, clean);
    renderStats();

    // Tier 2: Optional LanguageTool API
    if (state.settings.useLT && clean.length >= 6) {
      try {
        const ltIssues = await Analyzer.analyzeLanguageTool(clean, opts);
        const extra = Analyzer.mergeIssues(offline.issues, ltIssues).filter(
          (i) => i.source === 'languagetool'
        );
        if (extra.length) {
          addIssues({ issues: extra, corrected: offline.corrected }, clean);
        }
      } catch (_) {}
    }

    // Tier 3: Optional BYO AI deep rewrite
    if (state.settings.aiProvider !== 'none' && state.settings.aiKey.trim() && clean.length >= 6) {
      try {
        const aiRes = await Analyzer.analyzeWithAI(clean, opts);
        if (aiRes && aiRes.issues.length) {
          addIssues(aiRes, clean);
        }
      } catch (err) {
        showToast('AI key error');
      }
    }
  }

  // ── Rendering ──
  function isBookmarked(card) {
    return state.saved.some(
      (s) =>
        s.original.toLowerCase() === card.original.toLowerCase() &&
        s.replacement.toLowerCase() === card.replacement.toLowerCase()
    );
  }

  function renderCounts() {
    const counts = { all: state.cards.length, grammar: 0, outdated: 0, vocab: 0, style: 0 };
    for (const c of state.cards) counts[c.category] = (counts[c.category] || 0) + 1;
    $('cnt-all').textContent = counts.all;
    $('cnt-grammar').textContent = counts.grammar;
    $('cnt-outdated').textContent = counts.outdated;
    $('cnt-vocab').textContent = counts.vocab;
    $('cnt-style').textContent = counts.style;

    els.dockSavedBadge.hidden = state.saved.length === 0;
    els.dockSavedBadge.textContent = state.saved.length > 99 ? '99+' : String(state.saved.length);
  }

  function buildCardElement(card, opts = {}) {
    const el = document.createElement('article');
    el.className = `card cat-${card.category}${card.open ? ' is-open' : ''}`;
    el.dataset.uid = card.uid;
    el.dataset.ruleKey = card.id || '';

    const saved = isBookmarked(card);
    const hasReplacement = Boolean(card.replacement);
    const srcTag =
      card.source && card.source !== 'offline'
        ? `<span class="src-badge">${escapeHtml(card.source === 'languagetool' ? 'LT' : card.source)}</span>`
        : '';

    const altsHtml =
      card.alts && card.alts.length
        ? `<div class="alts-row">${card.alts
            .map((a) => `<button class="alt-chip" type="button" data-alt="${escapeHtml(a)}">${escapeHtml(a)}</button>`)
            .join('')}</div>`
        : '';

    el.innerHTML = `
      <div class="card-head">
        <div class="card-meta">
          <span class="tag-pill tag-${card.category}">${escapeHtml(card.tag || card.category)}</span>
          ${srcTag}
          <span class="card-time">${fmtClock(card.ts || Date.now())}</span>
        </div>
        <div class="card-actions">
          <button class="icon-btn sm act-speak" type="button" title="Listen" aria-label="Listen">${I.volume}</button>
          <button class="icon-btn sm act-copy" type="button" title="Copy" aria-label="Copy">${I.copy}</button>
          ${opts.isSavedView
            ? `<button class="icon-btn sm act-del" type="button" title="Remove" aria-label="Remove">${I.trash}</button>`
            : `<button class="icon-btn sm act-save${saved ? ' is-saved' : ''}" type="button" title="Save" aria-label="Save">${saved ? I.bookmarkFilled : I.bookmark}</button>
               <button class="icon-btn sm act-dismiss" type="button" title="Dismiss" aria-label="Dismiss">${I.x}</button>`
          }
        </div>
      </div>

      <div class="diff-row">
        <span class="diff-old">${escapeHtml(card.original)}</span>
        <span class="diff-arrow">${I.arrowRight}</span>
        ${hasReplacement
          ? `<span class="diff-new">${escapeHtml(card.replacement)}</span>`
          : `<span class="diff-del">remove</span>`
        }
      </div>

      ${altsHtml}

      <div class="card-foot">
        <span class="card-note">${escapeHtml(card.note)}</span>
        ${card.sentence ? `<button class="expand-btn act-expand" type="button" title="Full sentence" aria-label="Full sentence">${I.chevronDown}</button>` : ''}
      </div>

      ${card.sentence
        ? `<div class="card-context">
            <div>“${escapeHtml(card.sentence)}”</div>
            <div class="ctx-ok">→ “${escapeHtml(card.corrected || card.sentence)}”</div>
          </div>`
        : ''
      }
    `;

    el.querySelector('.act-speak').addEventListener('click', () => {
      speakText(card.corrected || card.replacement || card.original);
    });

    el.querySelector('.act-copy').addEventListener('click', (e) => {
      const val = card.replacement || card.corrected || '';
      navigator.clipboard?.writeText(val).catch(() => {});
      const btn = e.currentTarget;
      btn.innerHTML = I.check;
      showToast('Copied');
      setTimeout(() => { btn.innerHTML = I.copy; }, 1000);
    });

    el.querySelectorAll('.alt-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const chosen = chip.dataset.alt;
        navigator.clipboard?.writeText(chosen).catch(() => {});
        speakText(chosen);
        showToast(chosen);
      });
    });

    const exp = el.querySelector('.act-expand');
    if (exp) {
      exp.addEventListener('click', () => {
        card.open = !card.open;
        el.classList.toggle('is-open', card.open);
      });
    }

    if (opts.isSavedView) {
      el.querySelector('.act-del').addEventListener('click', () => {
        state.saved = state.saved.filter((s) => s.uid !== card.uid);
        saveBookmarks();
        renderCounts();
        renderSaved();
        renderStats();
      });
    } else {
      el.querySelector('.act-save').addEventListener('click', (e) => {
        const idx = state.saved.findIndex(
          (s) =>
            s.original.toLowerCase() === card.original.toLowerCase() &&
            s.replacement.toLowerCase() === card.replacement.toLowerCase()
        );
        if (idx >= 0) {
          state.saved.splice(idx, 1);
          e.currentTarget.classList.remove('is-saved');
          e.currentTarget.innerHTML = I.bookmark;
          showToast('Removed');
        } else {
          state.saved.unshift({ ...card });
          e.currentTarget.classList.add('is-saved');
          e.currentTarget.innerHTML = I.bookmarkFilled;
          showToast('Saved');
        }
        saveBookmarks();
        renderCounts();
        renderStats();
      });

      el.querySelector('.act-dismiss').addEventListener('click', () => {
        state.cards = state.cards.filter((c) => c.uid !== card.uid);
        renderCounts();
        renderCards();
        renderStats();
        syncPanelStatus();
      });
    }

    return el;
  }

  function renderCards() {
    const filtered =
      state.filter === 'all'
        ? state.cards
        : state.cards.filter((c) => c.category === state.filter);

    els.cardsList.innerHTML = '';
    els.liveEmpty.hidden = filtered.length > 0;
    for (const c of filtered) {
      els.cardsList.appendChild(buildCardElement(c));
    }
  }

  function renderSaved() {
    const q = (els.savedSearch.value || '').trim().toLowerCase();
    const list = q
      ? state.saved.filter(
          (s) =>
            s.original.toLowerCase().includes(q) ||
            (s.replacement || '').toLowerCase().includes(q) ||
            (s.note || '').toLowerCase().includes(q)
        )
      : state.saved;

    els.savedList.innerHTML = '';
    els.savedEmpty.hidden = list.length > 0;
    for (const s of list) {
      els.savedList.appendChild(buildCardElement(s, { isSavedView: true }));
    }
  }

  function renderStats() {
    const counts = { grammar: 0, outdated: 0, vocab: 0, style: 0 };
    for (const c of state.cards) counts[c.category] = (counts[c.category] || 0) + 1;
    const total = state.cards.length;

    const score =
      state.wordsSpoken === 0
        ? 100
        : Math.max(40, Math.min(100, Math.round(100 - (total / Math.max(state.wordsSpoken, 1)) * 85)));

    const circumference = 232.48;
    els.scoreArc.style.strokeDashoffset = String(circumference * (1 - score / 100));
    els.scoreNum.textContent = String(score);
    els.kpiWords.textContent = String(state.wordsSpoken);
    els.kpiIssues.textContent = String(total);
    els.kpiSaved.textContent = String(state.saved.length);

    const max = Math.max(1, counts.grammar, counts.outdated, counts.vocab, counts.style);
    ['grammar', 'outdated', 'vocab', 'style'].forEach((k) => {
      $(`snum-${k}`).textContent = String(counts[k]);
      $(`bar-${k}`).style.width = `${Math.round((counts[k] / max) * 100)}%`;
    });

    const repeats = Object.values(state.repeatMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    if (!repeats.length) {
      els.topRepeats.innerHTML = `<span style="font-size:12px;color:var(--ink-3)">No patterns yet</span>`;
    } else {
      els.topRepeats.innerHTML = repeats
        .map(
          (r) => `<div class="repeat-row">
            <span class="repeat-pair">
              <span class="repeat-bad">${escapeHtml(r.original)}</span>
              <span class="diff-arrow">${I.arrowRight}</span>
              <span class="repeat-good">${escapeHtml(r.replacement)}</span>
            </span>
            <span class="repeat-cnt">×${r.count}</span>
          </div>`
        )
        .join('');
    }
  }

  function renderPractice() {
    const pool = state.saved.length ? state.saved : state.cards;
    if (!pool.length) {
      els.practiceStage.innerHTML = `
        <div class="empty-state compact">
          <div class="empty-glyph">${I.play}</div>
          <div class="empty-title">Save or speak to drill</div>
          <button id="drillDemoBtn" class="btn-ghost" type="button">${I.zap}<span>Load demo</span></button>
        </div>
      `;
      $('drillDemoBtn').addEventListener('click', runDemoSample);
      return;
    }

    const idx = state.drillIndex % pool.length;
    const item = pool[idx];

    els.practiceStage.innerHTML = `
      <div class="drill-card">
        <div class="drill-step">${idx + 1} / ${pool.length}</div>
        <span class="tag-pill tag-${item.category}">${escapeHtml(item.tag || item.category)}</span>
        <div class="drill-prompt">${escapeHtml(item.original)}</div>
        ${state.drillRevealed
          ? `<div class="drill-answer">${escapeHtml(item.replacement || '(remove)')}</div>
             <div class="drill-note">${escapeHtml(item.note)}</div>`
          : ''
        }
        <div class="drill-controls">
          <button id="drillSpeak" class="btn-ghost" type="button" title="Hear">${I.volume}</button>
          ${state.drillRevealed
            ? `<button id="drillNext" class="btn-primary" type="button"><span>Next</span>${I.chevronRight}</button>`
            : `<button id="drillReveal" class="btn-primary" type="button"><span>Reveal</span></button>`
          }
        </div>
      </div>
    `;

    $('drillSpeak').addEventListener('click', () => {
      speakText(item.replacement || item.original);
    });

    if (state.drillRevealed) {
      $('drillNext').addEventListener('click', () => {
        state.drillIndex++;
        state.drillRevealed = false;
        renderPractice();
      });
    } else {
      $('drillReveal').addEventListener('click', () => {
        state.drillRevealed = true;
        speakText(item.replacement || '');
        renderPractice();
      });
    }
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.dock-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('is-active'));
    $(`view-${tab}`).classList.add('is-active');

    const showLiveChrome = tab === 'live';
    $('filterStrip').hidden = !showLiveChrome;
    if (!showLiveChrome) els.liveTranscript.hidden = true;
    else if (state.interimText || state.sessionUtterance || state.lastFinalText) {
      renderLiveTranscript(state.interimText || state.sessionUtterance || state.lastFinalText);
    }

    if (tab === 'saved') renderSaved();
    if (tab === 'stats') renderStats();
    if (tab === 'practice') renderPractice();
  }

  // ── Demo Sample ──
  function runDemoSample() {
    const samples = window.VERBA_DEMO_SAMPLES || [];
    if (!samples.length) return;
    const text = samples[state.demoIndex % samples.length];
    state.demoIndex++;
    state.sessionUtterance = text;
    state.lastFinalText = text;
    state.interimText = '';
    processUtterance(text, true);
    if (state.tab !== 'live') switchTab('live');
    showToast('Sample checked');
  }

  // ── Export Saved (.md) ──
  function exportSaved() {
    if (!state.saved.length) {
      showToast('Nothing saved');
      return;
    }
    const lines = [
      '# Verba — Saved English Corrections',
      '',
      '| Category | Instead of | Say | Note |',
      '| :--- | :--- | :--- | :--- |',
      ...state.saved.map(
        (s) => `| ${s.category} | ~~${s.original}~~ | **${s.replacement || '(remove)'}** | ${s.note || ''} |`
      )
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'verba-saved.md';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported');
  }

  // ── Events ──
  function bindEvents() {
    // Mode switcher
    document.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    // Capture toggle
    els.toggleBtn.addEventListener('click', toggleCapture);
    els.emptyStartBtn.addEventListener('click', () => {
      if (state.mode === 'text') els.textInput.focus();
      else toggleCapture();
    });
    els.demoBtn.addEventListener('click', runDemoSample);

    // Accent toggle (US / UK)
    els.accentBtn.addEventListener('click', () => {
      state.settings.accent = state.settings.accent === 'en-US' ? 'en-GB' : 'en-US';
      els.accentBtn.textContent = state.settings.accent === 'en-GB' ? 'UK' : 'US';
      if (recognition) recognition.lang = state.settings.accent;
      saveSettings();
      showToast(state.settings.accent === 'en-GB' ? 'British English' : 'American English');
    });

    // Theme toggle
    els.themeBtn.addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      saveSettings();
    });

    // Clear live session
    els.clearLiveBtn.addEventListener('click', () => {
      state.cards = [];
      state.wordsSpoken = 0;
      state.elapsedSec = 0;
      state.interimText = '';
      state.lastFinalText = '';
      state.sessionUtterance = '';
      state.liveCorrected = '';
      els.timerText.textContent = '00:00';
      els.liveTranscript.hidden = true;
      els.checkNowBtn.disabled = true;
      seenUtteranceHashes.clear();
      renderCounts();
      renderCards();
      renderStats();
      syncPanelStatus();
      showToast('Cleared');
    });

    // Live Check button & comparison strip actions
    els.checkNowBtn.addEventListener('click', checkCurrentSpeechNow);
    els.cmpCheckBtn.addEventListener('click', checkCurrentSpeechNow);
    els.cmpClearBtn.addEventListener('click', () => {
      state.interimText = '';
      state.lastFinalText = '';
      state.sessionUtterance = '';
      state.liveCorrected = '';
      els.liveTranscript.hidden = true;
      els.checkNowBtn.disabled = true;
    });
    els.cmpSpeakBtn.addEventListener('click', () => {
      speakText(state.liveCorrected || state.lastFinalText || state.interimText);
    });
    els.cmpCopyBtn.addEventListener('click', (e) => {
      const val = state.liveCorrected || state.lastFinalText || '';
      if (!val) return;
      navigator.clipboard?.writeText(val).catch(() => {});
      const btn = e.currentTarget;
      btn.innerHTML = I.check;
      showToast('Copied');
      setTimeout(() => { btn.innerHTML = I.copy; }, 1000);
    });

    // Filter dots
    document.querySelectorAll('.chip-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.dataset.filter;
        document.querySelectorAll('.chip-filter').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderCards();
      });
    });

    // Text check
    // Demo also populates the You → Correct comparison box clearly
    const submitText = () => {
      const val = (els.textInput.value || '').trim();
      if (!val) return;
      state.sessionUtterance = val;
      state.lastFinalText = val;
      processUtterance(val, true);
      els.textInput.value = '';
      if (state.tab !== 'live') switchTab('live');
    };
    els.textCheckBtn.addEventListener('click', submitText);
    els.textInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitText();
      }
    });

    // Saved controls
    els.savedSearch.addEventListener('input', renderSaved);
    els.exportBtn.addEventListener('click', exportSaved);
    els.clearSavedBtn.addEventListener('click', () => {
      if (!state.saved.length) return;
      state.saved = [];
      saveBookmarks();
      renderCounts();
      renderSaved();
      renderStats();
      showToast('Cleared saved');
    });

    // Bottom dock
    document.querySelectorAll('.dock-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Settings sheet
    const openSettings = () => {
      els.settingsBackdrop.hidden = false;
      els.settingsSheet.hidden = false;
    };
    const closeSettings = () => {
      els.settingsBackdrop.hidden = true;
      els.settingsSheet.hidden = true;
    };
    els.settingsBtn.addEventListener('click', openSettings);
    els.settingsClose.addEventListener('click', closeSettings);
    els.settingsBackdrop.addEventListener('click', closeSettings);

    ['grammar', 'outdated', 'vocab', 'style'].forEach((k) => {
      $(`opt-${k}`).addEventListener('change', (e) => {
        state.settings[k] = e.target.checked;
        saveSettings();
      });
    });

    $('opt-lt').addEventListener('change', (e) => {
      state.settings.useLT = e.target.checked;
      saveSettings();
    });

    $('opt-ai-provider').addEventListener('change', (e) => {
      state.settings.aiProvider = e.target.value;
      $('aiKeyWrap').hidden = e.target.value === 'none';
      saveSettings();
    });

    $('opt-ai-key').addEventListener('input', (e) => {
      state.settings.aiKey = e.target.value;
      saveSettings();
    });

    $('opt-ignore').addEventListener('input', (e) => {
      state.settings.ignore = e.target.value;
      saveSettings();
    });

    // Messages from background / Meet bridge / mic permission tab
    chrome.runtime.onMessage?.addListener((msg) => {
      if (!msg || !msg.type) return;
      if (msg.type === 'VERBA_MEET_CAPTION' && state.listening && state.mode === 'meet') {
        if (msg.isFinal) {
          state.sessionUtterance = msg.text;
          state.lastFinalText = msg.text;
          state.interimText = '';
          processUtterance(msg.text, true);
        } else {
          state.interimText = msg.text;
          renderLiveTranscript(msg.text);
        }
      }
      if (msg.type === 'VERBA_MIC_PERMISSION_GRANTED') {
        hideBanner();
        if (state.mode === 'mic' && !state.listening) {
          startMicCapture();
        }
      }
    });
  }

  // ── Init ──
  async function init() {
    mountIcons();
    await loadStorage();
    applyTheme();
    syncSettingsUI();
    bindEvents();
    renderCounts();
    renderCards();
    renderStats();
    syncPanelStatus();
  }

  init();
})();
