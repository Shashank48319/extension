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
    useLT: true,
    aiProvider: 'none',
    aiKey: '',
    ignore: '',
    voiceCoach: true,
    voiceStyle: 'short', // 'short' | 'fix' | 'sentence'
    voiceName: '',
    voiceRate: 1.0,
    autoMeet: true,
    inMeetToast: true,
    autoCC: true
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
    liveExtraIssues: [], // async LanguageTool / AI issues merged into the live comparison box
    cards: [], // { uid, id, ruleId, category, tag, original, replacement, alts, note, sentence, corrected, source, ts, open }
    saved: [], // persisted bookmarked cards
    repeatMap: {}, // key: "old=>new" -> { original, replacement, count }
    settings: { ...DEFAULT_SETTINGS },
    demoIndex: 0,
    drillIndex: 0,
    drillRevealed: false,
    meet: {
      connected: false,
      platform: 'Google Meet',
      tabId: null,
      title: '',
      code: '',
      inCall: false,
      captionsOn: false,
      selfName: '',
      participants: [],
      participantCount: 0,
      peopleOpen: false,
      txOpen: false,
      transcript: []
    }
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

  // Meet tab audio capture handles
  let meetAudioStream = null;
  let meetAudioCtx = null;
  let meetAnalyser = null;
  let meetRafId = null;
  let meetRecorder = null;
  let meetAudioChunks = [];
  let meetAudioBlob = null;
  let meetAudioTimerId = null;
  let meetAudioSec = 0;
  let meetAudioActive = false;

  // Voice Coach TTS guard & cross-source dedupe
  let isSpeakingTTS = false;
  let lastTTSEndAt = 0;
  const recentSpokenTips = new Map(); // key -> timestamp
  const recentCoachedByText = new Map(); // normalized -> timestamp

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const els = {
    voiceCoachBtn: $('voiceCoachBtn'),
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
    meetCard: $('meetCard'),
    meetDot: $('meetDot'),
    meetTitle: $('meetTitle'),
    meetCode: $('meetCode'),
    meetSub: $('meetSub'),
    meetCcBtn: $('meetCcBtn'),
    meetPeopleBtn: $('meetPeopleBtn'),
    meetPeopleIco: $('meetPeopleIco'),
    meetPeopleCount: $('meetPeopleCount'),
    meetTxToggle: $('meetTxToggle'),
    meetTxIco: $('meetTxIco'),
    meetTxCount: $('meetTxCount'),
    meetFocusBtn: $('meetFocusBtn'),
    meetRefreshBtn: $('meetRefreshBtn'),
    meetPeopleRow: $('meetPeopleRow'),
    meetAudioBtn: $('meetAudioBtn'),
    meetAudioIco: $('meetAudioIco'),
    meetAudioLabel: $('meetAudioLabel'),
    meetWaveform: $('meetWaveform'),
    meetAudioTimer: $('meetAudioTimer'),
    meetAudioCheckBtn: $('meetAudioCheckBtn'),
    meetAudioSaveBtn: $('meetAudioSaveBtn'),
    meetTxPanel: $('meetTxPanel'),
    meetCopyTxBtn: $('meetCopyTxBtn'),
    meetClearTxBtn: $('meetClearTxBtn'),
    meetTxList: $('meetTxList'),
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
    els.meetPeopleIco.innerHTML = I.users;
    els.meetTxIco.innerHTML = I.messageSquare;
    els.meetFocusBtn.innerHTML = I.externalLink;
    els.meetRefreshBtn.innerHTML = I.rotate;
    els.meetAudioIco.innerHTML = I.headphones;
    els.meetAudioCheckBtn.innerHTML = I.zap;
    els.meetAudioSaveBtn.innerHTML = I.download;
    els.meetCopyTxBtn.innerHTML = I.copy;
    els.meetClearTxBtn.innerHTML = I.trash;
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

  function updateVoiceCoachIcon() {
    const on = state.settings.voiceCoach !== false;
    els.voiceCoachBtn.innerHTML = on ? I.volume : I.volumeX;
    els.voiceCoachBtn.classList.toggle('is-voice-on', on);
    els.voiceCoachBtn.title = on
      ? 'Voice Coach: ON (click to mute speaking)'
      : 'Voice Coach: OFF (click to enable speaking)';
  }

  // ── Persistence ──
  function loadStorage() {
    return new Promise((resolve) => {
      if (!chrome?.storage?.local) return resolve();
      chrome.storage.local.get(['verba_settings', 'verba_saved', 'verba_repeats', 'verba_lt_v12'], (res) => {
        if (res.verba_settings) {
          state.settings = { ...DEFAULT_SETTINGS, ...res.verba_settings };
        }
        // Enable free LanguageTool once on upgrade from v1.0/v1.1 so grammar checks aren't missed
        if (!res.verba_lt_v12) {
          state.settings.useLT = true;
          chrome.storage.local.set({ verba_lt_v12: true, verba_settings: state.settings });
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
        count: state.cards.length,
        autoMeet: state.settings.autoMeet !== false,
        inMeetToast: state.settings.inMeetToast !== false,
        autoCC: state.settings.autoCC !== false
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

  function pickBestVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    if (state.settings.voiceName) {
      const exact = voices.find((v) => v.name === state.settings.voiceName);
      if (exact) return exact;
    }
    const langPrefix = state.settings.accent === 'en-GB' ? 'en-GB' : 'en-US';
    return (
      voices.find((v) => v.lang === langPrefix && /natural|neural|aria|jenny|samantha|google/i.test(v.name)) ||
      voices.find((v) => v.lang === langPrefix) ||
      voices.find((v) => v.lang.startsWith('en')) ||
      voices[0]
    );
  }

  function populateVoices() {
    const sel = $('opt-voice-name');
    if (!sel || !('speechSynthesis' in window)) return;
    const voices = (window.speechSynthesis.getVoices() || []).filter((v) => v.lang.startsWith('en'));
    const cur = state.settings.voiceName || '';
    sel.innerHTML = `<option value="">Voice: Auto (best English)</option>` +
      voices.map((v) => `<option value="${escapeHtml(v.name)}"${v.name === cur ? ' selected' : ''}>${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>`).join('');
  }

  function speakText(text, queue = false) {
    if (!('speechSynthesis' in window) || !text) return;
    if (!queue) window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickBestVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang || state.settings.accent;
    u.rate = Math.max(0.75, Math.min(1.4, Number(state.settings.voiceRate || 1.0)));
    u.onstart = () => { isSpeakingTTS = true; };
    u.onend = () => { isSpeakingTTS = false; lastTTSEndAt = Date.now(); };
    u.onerror = () => { isSpeakingTTS = false; lastTTSEndAt = Date.now(); };
    window.speechSynthesis.speak(u);
  }

  function speakCorrection(card) {
    if (!state.settings.voiceCoach || !card) return;
    const key = `${(card.original || '').toLowerCase()}=>${(card.replacement || '').toLowerCase()}`;
    const now = Date.now();
    const prev = recentSpokenTips.get(key) || 0;
    if (now - prev < 8000) return;
    recentSpokenTips.set(key, now);
    if (recentSpokenTips.size > 40) {
      const oldest = recentSpokenTips.keys().next().value;
      recentSpokenTips.delete(oldest);
    }

    const style = state.settings.voiceStyle || 'short';
    let phrase = '';
    if (style === 'fix') {
      phrase = card.replacement || `skip ${card.original}`;
    } else if (style === 'sentence') {
      phrase = card.corrected || card.replacement || '';
    } else {
      phrase = card.replacement ? `Say: ${card.replacement}` : `Drop ${card.original}`;
    }
    if (phrase) speakText(phrase, false);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    updateThemeIcon();
    updateVoiceCoachIcon();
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
    $('opt-voice-coach').checked = state.settings.voiceCoach !== false;
    $('opt-voice-style').value = state.settings.voiceStyle || 'short';
    $('opt-voice-rate').value = String(state.settings.voiceRate || 1.0);
    $('voiceRateVal').textContent = `${Number(state.settings.voiceRate || 1.0).toFixed(2).replace(/\.00$/, '.0')}×`;
    $('opt-auto-meet').checked = state.settings.autoMeet !== false;
    $('opt-meet-toast').checked = state.settings.inMeetToast !== false;
    $('opt-auto-cc').checked = state.settings.autoCC !== false;
    $('aiKeyWrap').hidden = state.settings.aiProvider === 'none';
    els.accentBtn.textContent = state.settings.accent === 'en-GB' ? 'UK' : 'US';
    updateVoiceCoachIcon();
    populateVoices();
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
    // Always look for any active Google Meet / Teams / Zoom tab right away (unified mode)
    if (state.settings.autoMeet !== false) {
      attachMeetTab(false);
    }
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
      // Ignore brief TTS speaker echo so Verba doesn't correct its own spoken voice
      if (isSpeakingTTS || Date.now() - lastTTSEndAt < 380) return;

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
          // Keep display buffer snappy (last ~260 chars)
          if (state.sessionUtterance.length > 260) {
            state.sessionUtterance = transcript;
          }
          // Check full accumulated turn when longer so cross-chunk errors aren't missed
          const toAnalyze = state.sessionUtterance.length > transcript.length
            ? state.sessionUtterance
            : transcript;
          processUtterance(toAnalyze, true);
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

  function applyMeetSnapshot(snapshot, tabId) {
    if (!snapshot) return;
    const m = state.meet;
    m.connected = true;
    m.platform = snapshot.platform || 'Google Meet';
    if (tabId !== undefined && tabId !== null) m.tabId = tabId;
    m.title = snapshot.title || m.platform;
    m.code = snapshot.code || '';
    m.inCall = !!snapshot.inCall;
    m.captionsOn = !!snapshot.captionsOn;
    m.selfName = snapshot.selfName || '';
    m.participants = Array.isArray(snapshot.participants) ? snapshot.participants : [];
    m.participantCount = Number(snapshot.participantCount || m.participants.length || 0);
    renderMeetCard();
    if (state.mode === 'meet' && state.listening) {
      updateMeetBanner();
    }
  }

  function resetMeetConnection() {
    const m = state.meet;
    m.connected = false;
    m.platform = 'Google Meet';
    m.tabId = null;
    m.title = '';
    m.code = '';
    m.inCall = false;
    m.captionsOn = false;
    m.selfName = '';
    m.participants = [];
    m.participantCount = 0;
    m.peopleOpen = false;
    renderMeetCard();
  }

  function updateMeetBanner() {
    if (state.mode !== 'meet') return;
    if (!state.meet.connected) {
      showBanner('Open a Google Meet tab to connect', 'Retry', () => attachMeetTab(true));
      return;
    }
    if (!state.meet.inCall) {
      showBanner('Waiting to join the Google Meet call');
      return;
    }
    if (!state.meet.captionsOn) {
      showBanner('Turn on CC (Captions) to read the meeting', 'Turn on CC', enableMeetCaptions);
      return;
    }
    hideBanner();
  }

  function attachMeetTab(showFeedback = false) {
    if (!chrome?.runtime?.sendMessage) return Promise.resolve(false);
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'VERBA_ATTACH_MEET' }, (res) => {
        if (chrome.runtime.lastError || !res || !res.ok) {
          resetMeetConnection();
          updateMeetBanner();
          if (showFeedback) showToast('No Meet tab found');
          resolve(false);
          return;
        }
        applyMeetSnapshot(res.snapshot, res.tabId);
        updateMeetBanner();
        if (showFeedback) showToast('Connected to Meet');
        resolve(true);
      });
    });
  }

  function enableMeetCaptions() {
    chrome.runtime.sendMessage({
      type: 'VERBA_MEET_ACTION',
      tabId: state.meet.tabId,
      action: 'enable_captions'
    }, (res) => {
      if (chrome.runtime.lastError || !res || !res.ok) {
        showToast('Click CC inside Meet');
        return;
      }
      state.meet.captionsOn = true;
      renderMeetCard();
      updateMeetBanner();
      showToast(res.toggled ? 'Captions turned on' : 'Captions already on');
      setTimeout(() => attachMeetTab(false), 900);
    });
  }

  function focusMeetTab() {
    chrome.runtime.sendMessage({
      type: 'VERBA_MEET_ACTION',
      tabId: state.meet.tabId,
      action: 'focus_tab'
    });
  }

  function upsertMeetTranscript(msg) {
    const clean = String(msg.text || '').trim();
    if (!clean) return;
    const tx = state.meet.transcript;
    const key = msg.key || '';
    const isSelf = msg.isSelf === true;
    const speaker = isSelf ? 'You' : (msg.speaker || 'Speaker');
    const ts = msg.ts || Date.now();
    const isFinal = !!msg.isFinal;

    let idx = -1;
    if (key) {
      idx = tx.findIndex((item) => item.key === key);
    } else if (tx.length && !tx[tx.length - 1].isFinal && tx[tx.length - 1].speaker === speaker) {
      idx = tx.length - 1;
    }

    if (idx >= 0) {
      tx[idx] = { ...tx[idx], speaker, isSelf, text: clean, isFinal, ts };
    } else {
      tx.push({ key: key || `${ts}-${tx.length}`, speaker, isSelf, text: clean, isFinal, ts });
      if (tx.length > 200) tx.splice(0, tx.length - 200);
    }

    // Auto-reveal transcript once captions start flowing
    if (tx.length === 1 && !state.meet.txOpen) {
      state.meet.txOpen = true;
    }
    renderMeetTranscript();
    els.meetTxCount.textContent = String(tx.length);
  }

  function renderMeetTranscript() {
    const tx = state.meet.transcript;
    els.meetTxCount.textContent = String(tx.length);
    els.meetTxPanel.hidden = !state.meet.txOpen;
    els.meetTxToggle.classList.toggle('is-open', state.meet.txOpen);

    if (!tx.length) {
      els.meetTxList.innerHTML = `<div class="meet-tx-empty">Turn on CC and press Start to stream all speakers</div>`;
      return;
    }

    els.meetTxList.innerHTML = tx
      .map(
        (row) => `<div class="tx-row${row.isSelf ? ' is-self' : ''}${row.isFinal ? '' : ' is-interim'}">
          <div class="tx-meta">
            <span class="tx-speaker">${escapeHtml(row.speaker)}</span>
            <span class="tx-time">${fmtClock(row.ts)}</span>
          </div>
          <div class="tx-text">${escapeHtml(row.text)}</div>
        </div>`
      )
      .join('');
    els.meetTxList.scrollTop = els.meetTxList.scrollHeight;
  }

  function renderMeetCard() {
    const autoShow = state.settings.autoMeet !== false && state.meet.connected;
    const showCard = state.tab === 'live' && (state.mode === 'meet' || autoShow);
    els.meetCard.hidden = !showCard;
    if (!showCard) return;

    const m = state.meet;
    const isGoogleMeet = !m.platform || m.platform === 'Google Meet';
    els.meetDot.classList.toggle('is-live', m.connected && m.inCall);
    els.meetDot.classList.toggle('is-lobby', m.connected && !m.inCall);

    if (!m.connected) {
      els.meetTitle.textContent = 'No Meet tab';
      els.meetCode.hidden = true;
      els.meetSub.textContent = 'Open Meet, Teams, or Zoom to connect';
      els.meetCcBtn.hidden = true;
      els.meetPeopleBtn.hidden = true;
      els.meetTxToggle.hidden = false;
      els.meetFocusBtn.hidden = true;
      els.meetPeopleRow.hidden = true;
      renderMeetTranscript();
      return;
    }

    els.meetTitle.textContent = m.title || m.platform;
    if (m.code) {
      els.meetCode.hidden = false;
      els.meetCode.textContent = m.code;
    } else if (!isGoogleMeet) {
      els.meetCode.hidden = false;
      els.meetCode.textContent = m.platform;
    } else {
      els.meetCode.hidden = true;
    }

    if (!isGoogleMeet) {
      els.meetSub.textContent = `${m.platform} connected · Use Mic or Meet audio`;
      els.meetCcBtn.hidden = true;
      els.meetPeopleBtn.hidden = true;
      els.meetTxToggle.hidden = true;
      els.meetTxPanel.hidden = true;
      els.meetFocusBtn.hidden = false;
      els.meetPeopleRow.hidden = true;
      return;
    }

    els.meetTxToggle.hidden = false;

    if (!m.inCall) {
      els.meetSub.textContent = 'Lobby · Waiting to join';
    } else if (!m.captionsOn) {
      els.meetSub.textContent = 'In call · Turn on CC to read live';
    } else {
      const liveNow = (state.listening && state.mode === 'meet') || state.settings.autoMeet !== false;
      els.meetSub.textContent = liveNow
        ? 'Auto-connected · Coaching You live'
        : 'Connected · Ready to coach You';
    }

    els.meetCcBtn.hidden = !m.inCall;
    els.meetCcBtn.textContent = m.captionsOn ? 'CC On' : 'CC Off';
    els.meetCcBtn.classList.toggle('is-on', m.captionsOn);
    els.meetCcBtn.classList.toggle('is-warn', !m.captionsOn);
    els.meetCcBtn.title = m.captionsOn ? 'Captions are on' : 'Click to turn on Meet captions';

    const showPeople = m.inCall && (m.participantCount > 0 || m.participants.length > 0);
    els.meetPeopleBtn.hidden = !showPeople;
    els.meetPeopleCount.textContent = String(m.participantCount || m.participants.length);
    els.meetPeopleBtn.classList.toggle('is-open', m.peopleOpen && showPeople);

    els.meetFocusBtn.hidden = false;

    if (m.peopleOpen && m.participants.length) {
      els.meetPeopleRow.hidden = false;
      els.meetPeopleRow.innerHTML = m.participants
        .map(
          (p) => `<span class="person-chip${p.isSelf ? ' is-self' : ''}" title="${escapeHtml(p.name)}">${escapeHtml(p.isSelf ? (/^you$/i.test(p.name) ? 'You' : `${p.name} (You)`) : p.name)}</span>`
        )
        .join('');
    } else {
      els.meetPeopleRow.hidden = true;
    }

    renderMeetTranscript();
  }

  // ── Google Meet Tab Audio Capture (tabCapture + fallback displayMedia) ──
  function stopMeetAudioCapture() {
    meetAudioActive = false;
    if (meetAudioTimerId) {
      clearInterval(meetAudioTimerId);
      meetAudioTimerId = null;
    }
    if (meetRafId) {
      cancelAnimationFrame(meetRafId);
      meetRafId = null;
    }
    if (meetRecorder && meetRecorder.state !== 'inactive') {
      try { meetRecorder.stop(); } catch (_) {}
    }
    meetRecorder = null;
    meetAnalyser = null;
    if (meetAudioCtx) {
      meetAudioCtx.close().catch(() => {});
      meetAudioCtx = null;
    }
    if (meetAudioStream) {
      meetAudioStream.getTracks().forEach((t) => t.stop());
      meetAudioStream = null;
    }
    els.meetAudioBtn.classList.remove('is-live');
    els.meetAudioLabel.textContent = 'Meet audio';
    els.meetWaveform.classList.remove('is-live');
    els.meetWaveform.querySelectorAll('span').forEach((b) => { b.style.height = '3px'; });
    els.meetAudioSaveBtn.hidden = !meetAudioBlob;
    els.meetAudioCheckBtn.hidden = !meetAudioBlob;
  }

  function startMeetAudioVisualizerAndRecorder(stream) {
    meetAudioStream = stream;
    meetAudioActive = true;
    meetAudioSec = 0;
    meetAudioChunks = [];
    meetAudioBlob = null;
    els.meetAudioTimer.textContent = '00:00';
    els.meetAudioBtn.classList.add('is-live');
    els.meetAudioLabel.textContent = 'Stop audio';
    els.meetAudioSaveBtn.hidden = true;
    els.meetAudioCheckBtn.hidden = true;

    try {
      meetAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = meetAudioCtx.createMediaStreamSource(stream);
      meetAnalyser = meetAudioCtx.createAnalyser();
      meetAnalyser.fftSize = 64;
      src.connect(meetAnalyser);
      // CRITICAL: Route tab audio back to speakers so the user still hears Google Meet!
      src.connect(meetAudioCtx.destination);

      const bars = [...els.meetWaveform.querySelectorAll('span')];
      const data = new Uint8Array(meetAnalyser.frequencyBinCount);
      els.meetWaveform.classList.add('is-live');

      const tick = () => {
        if (!meetAnalyser) return;
        meetAnalyser.getByteFrequencyData(data);
        bars.forEach((bar, i) => {
          const val = data[i * 2 + 1] || 0;
          const h = 3 + Math.min(9, Math.round((val / 255) * 11));
          bar.style.height = `${h}px`;
        });
        meetRafId = requestAnimationFrame(tick);
      };
      tick();
    } catch (_) {}

    // Record audio stream into .webm for download or AI transcription
    try {
      const audioOnly = new MediaStream(stream.getAudioTracks());
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      meetRecorder = new MediaRecorder(audioOnly, { mimeType: mime });
      meetRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) meetAudioChunks.push(e.data);
      };
      meetRecorder.onstop = () => {
        if (meetAudioChunks.length) {
          meetAudioBlob = new Blob(meetAudioChunks, { type: mime });
          els.meetAudioSaveBtn.hidden = false;
          els.meetAudioCheckBtn.hidden = false;
        }
      };
      meetRecorder.start(1000);
    } catch (_) {}

    // Auto-stop if track ends (e.g. Meet tab closed or user stops sharing)
    stream.getAudioTracks().forEach((track) => {
      track.addEventListener('ended', () => {
        if (meetAudioActive) stopMeetAudioCapture();
      });
    });

    meetAudioTimerId = setInterval(() => {
      meetAudioSec++;
      els.meetAudioTimer.textContent = fmtTimer(meetAudioSec);
    }, 1000);
  }

  async function startMeetAudioCapture() {
    if (meetAudioActive) {
      stopMeetAudioCapture();
      showToast('Meet audio stopped');
      return;
    }

    // Attempt 1: Seamless Chrome tabCapture stream ID for the Google Meet tab
    let stream = null;
    try {
      const res = await new Promise((resolve) => {
        chrome.runtime.sendMessage({
          type: 'VERBA_GET_TAB_AUDIO_ID',
          tabId: state.meet.tabId
        }, (r) => resolve(chrome.runtime.lastError ? { ok: false, reason: chrome.runtime.lastError.message } : r));
      });

      if (res && res.ok && res.streamId) {
        if (res.tabId) state.meet.tabId = res.tabId;
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            mandatory: {
              chromeMediaSource: 'tab',
              chromeMediaSourceId: res.streamId
            }
          },
          video: false
        });
      }
    } catch (_) {
      stream = null;
    }

    // Attempt 2: Fallback to browser tab-audio picker if tabCapture wasn't invoked on the tab yet
    if (!stream && navigator.mediaDevices?.getDisplayMedia) {
      try {
        const display = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: true
        });
        // Discard video immediately; keep only the meeting audio track
        display.getVideoTracks().forEach((t) => t.stop());
        if (display.getAudioTracks().length) {
          stream = new MediaStream(display.getAudioTracks());
        } else {
          showToast('Enable "Share tab audio"');
          return;
        }
      } catch (_) {
        showToast('Meet audio cancelled');
        return;
      }
    }

    if (!stream) {
      showBanner('Click the Verba icon while on Meet, then tap Meet audio');
      return;
    }

    startMeetAudioVisualizerAndRecorder(stream);
    showToast('Capturing Meet audio');
  }

  function downloadMeetAudio() {
    if (!meetAudioBlob) {
      showToast('No audio recorded');
      return;
    }
    const url = URL.createObjectURL(meetAudioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `verba-meet-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Audio saved');
  }

  async function transcribeAndCheckMeetAudio() {
    if (!meetAudioBlob) {
      showToast('Record Meet audio first');
      return;
    }
    if (state.settings.aiProvider === 'none' || !state.settings.aiKey.trim()) {
      showBanner('Add a Gemini, Groq, or OpenAI key in Settings to transcribe audio', 'Settings', () => {
        els.settingsBackdrop.hidden = false;
        els.settingsSheet.hidden = false;
      });
      return;
    }
    showToast('Transcribing audio…');
    try {
      const text = await Analyzer.transcribeAudioBlob(meetAudioBlob, getAnalyzerOpts());
      if (!text) {
        showToast('No speech detected');
        return;
      }
      state.sessionUtterance = text;
      state.lastFinalText = text;
      state.interimText = '';
      processUtterance(text, true);
      showToast('Audio checked');
    } catch (err) {
      showToast('Audio transcribe failed');
    }
  }

  async function startMeetCapture() {
    hideBanner();
    setCaptureVisual(true, 'Meet sync');
    startTimer();
    const ok = await attachMeetTab(false);
    if (ok && state.meet.inCall && state.meet.captionsOn) {
      state.meet.txOpen = true;
      renderMeetTranscript();
    }
    updateMeetBanner();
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
    if (state.mode === 'meet') renderMeetCard();
    else hideBanner();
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
    const norm = candidate.toLowerCase().replace(/[^a-z0-9\s']/g, '').replace(/\s+/g, ' ').trim().slice(0, 180);
    recentCoachedByText.delete(norm);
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
    renderMeetCard();
    if (nextMode === 'text') {
      els.statusLabel.textContent = 'Text check';
      setTimeout(() => els.textInput.focus(), 40);
    } else if (nextMode === 'meet') {
      els.statusLabel.textContent = 'Meet ready';
      attachMeetTab(false);
    } else {
      els.statusLabel.textContent = 'Ready';
    }
    syncPanelStatus();
    // Always look for any active Google Meet / Teams / Zoom tab right away (unified mode)
    if (state.settings.autoMeet !== false) {
      attachMeetTab(false);
    }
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

  function renderLiveTranscript(text, extraIssues) {
    const clean = (text || '').trim();
    els.checkNowBtn.disabled = !clean;

    if (!clean) {
      els.liveTranscript.hidden = true;
      state.liveCorrected = '';
      state.liveExtraIssues = [];
      return;
    }

    if (Array.isArray(extraIssues)) {
      state.liveExtraIssues = extraIssues;
    }

    const offline = Analyzer.analyzeOffline(clean, getAnalyzerOpts());
    // Merge async LanguageTool / AI issues belonging to the current sentence
    const matchingExtras = state.liveExtraIssues.filter((i) => {
      if (!i || i.sentence !== clean) return false;
      return true;
    });
    const mergedIssues = matchingExtras.length
      ? Analyzer.mergeIssues(offline.issues, matchingExtras)
      : offline.issues;

    state.liveCorrected = mergedIssues.length
      ? Analyzer.applyIssuesToSentence(clean, mergedIssues)
      : clean;

    if (state.tab === 'live') {
      els.liveTranscript.hidden = !clean;
    } else {
      els.liveTranscript.hidden = true;
    }

    if (!mergedIssues.length) {
      els.transcriptText.textContent = clean;
      els.liveIssueBadge.hidden = true;
      els.transcriptCorrect.innerHTML = `<span class="cmp-clean">✓</span> ${escapeHtml(clean)}`;
      return;
    }

    let html = '';
    let cursor = 0;
    for (const iss of mergedIssues) {
      if (iss.start < cursor) continue;
      html += escapeHtml(clean.slice(cursor, iss.start));
      html += `<span class="hl hl-${iss.category}" data-jump="${escapeHtml(iss.id)}">${escapeHtml(clean.slice(iss.start, iss.end))}</span>`;
      cursor = iss.end;
    }
    html += escapeHtml(clean.slice(cursor));
    els.transcriptText.innerHTML = html;

    els.liveIssueBadge.hidden = false;
    els.liveIssueBadge.textContent = String(mergedIssues.length);
    els.transcriptCorrect.innerHTML = buildCorrectedHtml(clean, mergedIssues);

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

      // Newest card just added
      const newest = state.cards[0];
      if (newest) {
        // Show floating correction card directly inside Google Meet
        if (state.settings.inMeetToast !== false && state.meet.connected && state.meet.inCall) {
          try {
            const p = chrome.runtime.sendMessage({ type: 'VERBA_MEET_CORRECTION', card: newest });
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_) {}
        }
        // Speak the correction aloud when Voice Coach (Speaking mode) is ON
        speakCorrection(newest);
      }
    }
  }

  async function processUtterance(text, isFinal) {
    const clean = (text || '').trim();
    if (!clean) return;
    renderLiveTranscript(clean);

    if (!isFinal) return;

    // Cross-source dedupe: avoid coaching the exact same line twice when Mic + Meet CC both hear you
    const norm = clean.toLowerCase().replace(/[^a-z0-9\s']/g, '').replace(/\s+/g, ' ').trim().slice(0, 180);
    const nowTs = Date.now();
    const lastSeen = recentCoachedByText.get(norm) || 0;
    if (norm && nowTs - lastSeen < 5000) return;
    recentCoachedByText.set(norm, nowTs);
    if (recentCoachedByText.size > 40) {
      const firstKey = recentCoachedByText.keys().next().value;
      recentCoachedByText.delete(firstKey);
    }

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

    // Tier 2: LanguageTool API (free, ON by default for broader grammar coverage)
    if (state.settings.useLT && clean.length >= 6) {
      try {
        const ltIssues = await Analyzer.analyzeLanguageTool(clean, opts);
        const extra = Analyzer.mergeIssues(offline.issues, ltIssues).filter(
          (i) => i.source === 'languagetool'
        );
        if (extra.length) {
          const tagged = extra.map((i) => ({ ...i, sentence: clean }));
          const mergedAll = Analyzer.mergeIssues(offline.issues, tagged);
          const corrected = Analyzer.applyIssuesToSentence(clean, mergedAll);
          addIssues({ issues: tagged, corrected }, clean);
          // Immediately update You -> Correct box so async fixes show up!
          const curDisplay = [state.sessionUtterance, state.interimText].filter(Boolean).join(' ').trim() || state.lastFinalText;
          if (curDisplay === clean) {
            renderLiveTranscript(clean, tagged);
          }
        }
      } catch (_) {}
    }

    // Tier 3: Optional BYO AI deep rewrite
    if (state.settings.aiProvider !== 'none' && state.settings.aiKey.trim() && clean.length >= 6) {
      try {
        const aiRes = await Analyzer.analyzeWithAI(clean, opts);
        if (aiRes && aiRes.issues.length) {
          const tagged = aiRes.issues.map((i) => ({ ...i, sentence: clean }));
          addIssues({ ...aiRes, issues: tagged }, clean);
          const curDisplay = [state.sessionUtterance, state.interimText].filter(Boolean).join(' ').trim() || state.lastFinalText;
          if (curDisplay === clean) {
            const existing = state.liveExtraIssues.filter((i) => i.sentence === clean);
            renderLiveTranscript(clean, [...existing, ...tagged]);
          }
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
    renderMeetCard();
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

    // Voice Coach (Speaking mode) quick toggle in header
    els.voiceCoachBtn.addEventListener('click', () => {
      state.settings.voiceCoach = !state.settings.voiceCoach;
      $('opt-voice-coach').checked = state.settings.voiceCoach;
      updateVoiceCoachIcon();
      saveSettings();
      if (state.settings.voiceCoach) {
        speakText('Voice coach on');
        showToast('Speaking mode ON');
      } else {
        window.speechSynthesis?.cancel();
        showToast('Speaking mode OFF');
      }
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
      state.liveExtraIssues = [];
      els.timerText.textContent = '00:00';
      els.liveTranscript.hidden = true;
      els.checkNowBtn.disabled = true;
      state.meet.transcript = [];
      seenUtteranceHashes.clear();
      renderMeetTranscript();
      renderCounts();
      renderCards();
      renderStats();
      syncPanelStatus();
      showToast('Cleared');
    });

    // Meet Context Card actions
    els.meetRefreshBtn.addEventListener('click', () => attachMeetTab(true));
    els.meetFocusBtn.addEventListener('click', focusMeetTab);
    els.meetAudioBtn.addEventListener('click', startMeetAudioCapture);
    els.meetAudioSaveBtn.addEventListener('click', downloadMeetAudio);
    els.meetAudioCheckBtn.addEventListener('click', transcribeAndCheckMeetAudio);
    els.meetCcBtn.addEventListener('click', () => {
      if (!state.meet.captionsOn) enableMeetCaptions();
      else showToast('Captions are on');
    });
    els.meetPeopleBtn.addEventListener('click', () => {
      state.meet.peopleOpen = !state.meet.peopleOpen;
      renderMeetCard();
    });
    els.meetTxToggle.addEventListener('click', () => {
      state.meet.txOpen = !state.meet.txOpen;
      renderMeetTranscript();
    });
    els.meetCopyTxBtn.addEventListener('click', () => {
      if (!state.meet.transcript.length) {
        showToast('No transcript yet');
        return;
      }
      const lines = state.meet.transcript.map(
        (r) => `[${fmtClock(r.ts)}] ${r.speaker}: ${r.text}`
      );
      navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
      showToast('Transcript copied');
    });
    els.meetClearTxBtn.addEventListener('click', () => {
      state.meet.transcript = [];
      renderMeetTranscript();
      showToast('Transcript cleared');
    });

    // Live Check button & comparison strip actions
    els.checkNowBtn.addEventListener('click', checkCurrentSpeechNow);
    els.cmpCheckBtn.addEventListener('click', checkCurrentSpeechNow);
    els.cmpClearBtn.addEventListener('click', () => {
      state.interimText = '';
      state.lastFinalText = '';
      state.sessionUtterance = '';
      state.liveCorrected = '';
      state.liveExtraIssues = [];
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

    $('opt-voice-coach').addEventListener('change', (e) => {
      state.settings.voiceCoach = e.target.checked;
      updateVoiceCoachIcon();
      saveSettings();
    });
    $('opt-voice-style').addEventListener('change', (e) => {
      state.settings.voiceStyle = e.target.value;
      saveSettings();
    });
    $('opt-voice-name').addEventListener('change', (e) => {
      state.settings.voiceName = e.target.value;
      saveSettings();
    });
    $('opt-voice-rate').addEventListener('input', (e) => {
      const v = Number(e.target.value || 1.0);
      state.settings.voiceRate = v;
      $('voiceRateVal').textContent = `${v.toFixed(2).replace(/\.00$/, '.0')}×`;
      saveSettings();
    });
    $('testVoiceBtn').addEventListener('click', () => {
      speakText('Say: I have to do this work');
    });

    $('opt-auto-meet').addEventListener('change', (e) => {
      state.settings.autoMeet = e.target.checked;
      saveSettings();
      syncPanelStatus();
      renderMeetCard();
      if (e.target.checked) attachMeetTab(false);
    });
    $('opt-meet-toast').addEventListener('change', (e) => {
      state.settings.inMeetToast = e.target.checked;
      saveSettings();
      syncPanelStatus();
    });
    $('opt-auto-cc').addEventListener('change', (e) => {
      state.settings.autoCC = e.target.checked;
      saveSettings();
      syncPanelStatus();
    });

    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', populateVoices);
    }

    // Messages from background / Meet bridge / mic permission tab
    chrome.runtime.onMessage?.addListener((msg) => {
      if (!msg || !msg.type) return;
      if (msg.type === 'VERBA_MEET_SNAPSHOT') {
        applyMeetSnapshot(msg.snapshot, msg.tabId);
      }
      if (msg.type === 'VERBA_MEET_DISCONNECTED') {
        if (!state.meet.tabId || msg.tabId === state.meet.tabId) {
          resetMeetConnection();
          updateMeetBanner();
        }
      }
      if (msg.type === 'VERBA_MEET_CAPTION') {
        const shouldConsume =
          (state.listening && state.mode === 'meet') ||
          (state.settings.autoMeet !== false && state.meet.inCall);
        if (!shouldConsume) return;

        // Always record all speakers in the meeting transcript for full context
        upsertMeetTranscript(msg);

        // Coach ONLY your speech ("You") — never create error cards for other speakers
        if (msg.isSelf === true) {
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
      }
      if (msg.type === 'VERBA_MIC_PERMISSION_GRANTED') {
        hideBanner();
        if (state.mode === 'mic' && !state.listening) {
          startMicCapture();
        }
      }
    });

    window.addEventListener('beforeunload', () => {
      if (meetAudioActive) stopMeetAudioCapture();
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
    // Always look for any active Google Meet / Teams / Zoom tab right away (unified mode)
    if (state.settings.autoMeet !== false) {
      attachMeetTab(false);
    }
  }

  init();
})();
