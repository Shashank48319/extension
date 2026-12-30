// Verba background service worker (Manifest V3)
// Auto-detects Google Meet (plus Teams/Zoom Web), auto-attaches meet-bridge.js,
// relays live captions + meeting snapshots to the Side Panel, and sends floating
// correction toasts right inside the active Google Meet call.

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {});
  }
  chrome.action.setBadgeBackgroundColor({ color: '#1F6F5C' });
  autoDetectAndSyncMeetings();
});

chrome.runtime.onStartup.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {});
  }
  autoDetectAndSyncMeetings();
});

let panelState = {
  active: false,
  mode: 'mic',
  count: 0,
  autoMeet: true,
  inMeetToast: true,
  autoCC: true
};

let lastMeetTabId = null;

function isMeetUrl(url) {
  return typeof url === 'string' && url.startsWith('https://meet.google.com/');
}

function getOtherMeetingPlatform(url) {
  if (typeof url !== 'string') return '';
  if (url.startsWith('https://teams.microsoft.com/') || url.startsWith('https://teams.live.com/')) {
    return 'Microsoft Teams';
  }
  if (url.startsWith('https://app.zoom.us/')) {
    return 'Zoom Web';
  }
  return '';
}

function isAnyMeetingUrl(url) {
  return isMeetUrl(url) || Boolean(getOtherMeetingPlatform(url));
}

function broadcastToMeetTabs(msg) {
  chrome.tabs.query({ url: 'https://meet.google.com/*' }, (tabs) => {
    for (const tab of tabs || []) {
      chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
    }
  });
}

async function ensureMeetBridge(tabId) {
  if (!tabId) return false;
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: 'VERBA_MEET_PING' });
    if (res && res.ok) return true;
  } catch (_) {
    // Not injected yet
  }

  try {
    await chrome.scripting.insertCSS({
      target: { tabId },
      files: ['content/meet-pill.css']
    }).catch(() => {});

    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content/meet-bridge.js']
    });
    return true;
  } catch (_) {
    return false;
  }
}

async function findBestMeetingTab() {
  const activeTabs = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  const activeMeet = (activeTabs || []).find((t) => isMeetUrl(t.url));
  if (activeMeet) return { tab: activeMeet, platform: 'Google Meet' };

  const allMeet = await chrome.tabs.query({ url: 'https://meet.google.com/*' }).catch(() => []);
  if (allMeet && allMeet.length) {
    const inRoom = allMeet.find((t) => /\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i.test(t.url || ''));
    return { tab: inRoom || allMeet[0], platform: 'Google Meet' };
  }

  // Fallback: detect Teams / Zoom Web tab
  const allTabs = await chrome.tabs.query({}).catch(() => []);
  const activeOther = (activeTabs || []).find((t) => getOtherMeetingPlatform(t.url));
  if (activeOther) {
    return { tab: activeOther, platform: getOtherMeetingPlatform(activeOther.url) };
  }
  const anyOther = (allTabs || []).find((t) => getOtherMeetingPlatform(t.url));
  if (anyOther) {
    return { tab: anyOther, platform: getOtherMeetingPlatform(anyOther.url) };
  }

  return null;
}

async function attachAndSnapshot() {
  const found = await findBestMeetingTab();
  if (!found) {
    lastMeetTabId = null;
    return { ok: false, reason: 'no_meet_tab' };
  }

  const { tab, platform } = found;
  lastMeetTabId = tab.id;

  // For Teams / Zoom Web, return tab metadata so Verba can coach via mic + tab audio
  if (platform !== 'Google Meet') {
    return {
      ok: true,
      tabId: tab.id,
      windowId: tab.windowId,
      platform,
      snapshot: {
        url: tab.url,
        platform,
        code: '',
        title: tab.title || platform,
        inCall: true,
        captionsOn: false,
        selfName: '',
        participants: [],
        participantCount: 0,
        ts: Date.now()
      }
    };
  }

  const injected = await ensureMeetBridge(tab.id);
  if (!injected) {
    return { ok: false, reason: 'inject_failed', tabId: tab.id, platform };
  }

  chrome.tabs.sendMessage(tab.id, {
    type: 'VERBA_STATUS_UPDATE',
    ...panelState
  }).catch(() => {});

  try {
    const snapshot = await chrome.tabs.sendMessage(tab.id, {
      type: 'VERBA_GET_MEET_SNAPSHOT'
    });
    return {
      ok: true,
      tabId: tab.id,
      windowId: tab.windowId,
      platform,
      snapshot: snapshot ? { ...snapshot, platform } : null
    };
  } catch (_) {
    return { ok: false, reason: 'snapshot_failed', tabId: tab.id, platform };
  }
}

async function autoDetectAndSyncMeetings() {
  if (!panelState.autoMeet) return;
  const res = await attachAndSnapshot().catch(() => null);
  if (res && res.ok && res.snapshot) {
    chrome.runtime.sendMessage({
      type: 'VERBA_MEET_SNAPSHOT',
      tabId: res.tabId,
      snapshot: res.snapshot
    }).catch(() => {});
  }
}

// Watch tab lifecycle so Verba connects automatically whenever any meeting opens or becomes active
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === lastMeetTabId) {
    lastMeetTabId = null;
    chrome.runtime.sendMessage({
      type: 'VERBA_MEET_DISCONNECTED',
      tabId
    }).catch(() => {});
    // If another meeting tab is still open, seamlessly switch to it
    setTimeout(() => autoDetectAndSyncMeetings(), 400);
  }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  if (!panelState.autoMeet) return;
  chrome.tabs.get(tabId, (tab) => {
    if (chrome.runtime.lastError || !tab) return;
    if (isAnyMeetingUrl(tab.url)) {
      lastMeetTabId = tab.id;
      autoDetectAndSyncMeetings();
    }
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && isAnyMeetingUrl(tab?.url)) {
    if (panelState.autoMeet || tabId === lastMeetTabId || (panelState.mode === 'meet' && panelState.active)) {
      lastMeetTabId = tabId;
      autoDetectAndSyncMeetings();
    }
  }
});

chrome.windows.onFocusChanged.addListener(() => {
  if (panelState.autoMeet) autoDetectAndSyncMeetings();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  switch (message.type) {
    case 'VERBA_PANEL_STATE': {
      panelState = {
        active: !!message.active,
        mode: message.mode || 'mic',
        count: Number(message.count || 0),
        autoMeet: message.autoMeet !== false,
        inMeetToast: message.inMeetToast !== false,
        autoCC: message.autoCC !== false
      };

      const badgeText =
        panelState.count > 0
          ? panelState.count > 99
            ? '99+'
            : String(panelState.count)
          : panelState.active
          ? '•'
          : '';

      chrome.action.setBadgeText({ text: badgeText });
      chrome.action.setBadgeBackgroundColor({
        color: panelState.count > 0 ? '#D14343' : '#1F6F5C'
      });

      broadcastToMeetTabs({
        type: 'VERBA_STATUS_UPDATE',
        ...panelState
      });
      sendResponse({ ok: true });
      break;
    }

    case 'VERBA_OPEN_PANEL': {
      const windowId = sender && sender.tab ? sender.tab.windowId : undefined;
      if (windowId !== undefined && chrome.sidePanel && chrome.sidePanel.open) {
        chrome.sidePanel
          .open({ windowId })
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ ok: false, error: String(err) }));
        return true;
      }
      sendResponse({ ok: false });
      break;
    }

    case 'VERBA_GET_STATUS': {
      sendResponse(panelState);
      break;
    }

    case 'VERBA_ATTACH_MEET': {
      attachAndSnapshot()
        .then((res) => sendResponse(res))
        .catch((err) => sendResponse({ ok: false, reason: String(err) }));
      return true;
    }

    case 'VERBA_GET_TAB_AUDIO_ID': {
      const requestedId = message.tabId || lastMeetTabId;
      (async () => {
        if (!chrome.tabCapture || !chrome.tabCapture.getMediaStreamId) {
          sendResponse({ ok: false, reason: 'tab_capture_unavailable' });
          return;
        }
        const tab = requestedId
          ? await chrome.tabs.get(requestedId).catch(() => null)
          : (await findBestMeetingTab())?.tab;
        if (!tab || !isAnyMeetingUrl(tab.url)) {
          sendResponse({ ok: false, reason: 'no_meet_tab' });
          return;
        }
        lastMeetTabId = tab.id;
        chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id }, (streamId) => {
          const err = chrome.runtime.lastError;
          if (err || !streamId) {
            sendResponse({
              ok: false,
              reason: err ? err.message : 'stream_id_failed',
              tabId: tab.id
            });
            return;
          }
          sendResponse({
            ok: true,
            streamId,
            tabId: tab.id,
            title: tab.title || 'Meeting'
          });
        });
      })();
      return true;
    }

    case 'VERBA_MEET_ACTION': {
      const targetId = message.tabId || lastMeetTabId;
      (async () => {
        const tab = targetId
          ? await chrome.tabs.get(targetId).catch(() => null)
          : (await findBestMeetingTab())?.tab;
        if (!tab || !isAnyMeetingUrl(tab.url)) {
          sendResponse({ ok: false, reason: 'no_meet_tab' });
          return;
        }
        lastMeetTabId = tab.id;

        if (message.action === 'focus_tab') {
          await chrome.tabs.update(tab.id, { active: true }).catch(() => {});
          if (tab.windowId !== undefined) {
            await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
          }
          sendResponse({ ok: true, tabId: tab.id });
          return;
        }

        if (!isMeetUrl(tab.url)) {
          sendResponse({ ok: false, reason: 'not_google_meet' });
          return;
        }

        const injected = await ensureMeetBridge(tab.id);
        if (!injected) {
          sendResponse({ ok: false, reason: 'inject_failed' });
          return;
        }

        if (message.action === 'enable_captions') {
          const res = await chrome.tabs.sendMessage(tab.id, { type: 'VERBA_ENABLE_CAPTIONS' }).catch(() => null);
          sendResponse(res || { ok: false, reason: 'cc_button_not_found' });
          return;
        }

        if (message.action === 'get_snapshot') {
          const snapshot = await chrome.tabs.sendMessage(tab.id, { type: 'VERBA_GET_MEET_SNAPSHOT' }).catch(() => null);
          sendResponse({ ok: Boolean(snapshot), tabId: tab.id, snapshot });
          return;
        }

        sendResponse({ ok: false, reason: 'unknown_action' });
      })();
      return true;
    }

    case 'VERBA_MEET_CORRECTION': {
      if (!panelState.inMeetToast) {
        sendResponse({ ok: true, skipped: true });
        break;
      }
      broadcastToMeetTabs({
        type: 'VERBA_SHOW_CORRECTION',
        card: message.card
      });
      sendResponse({ ok: true });
      break;
    }

    case 'VERBA_MEET_CAPTION': {
      const tabId = sender?.tab?.id || lastMeetTabId;
      if (tabId) lastMeetTabId = tabId;
      chrome.runtime.sendMessage({ ...message, tabId }).catch(() => {});
      sendResponse({ ok: true });
      break;
    }

    case 'VERBA_MEET_SNAPSHOT': {
      const tabId = sender?.tab?.id || lastMeetTabId;
      if (tabId) lastMeetTabId = tabId;
      chrome.runtime.sendMessage({
        type: 'VERBA_MEET_SNAPSHOT',
        tabId,
        snapshot: { ...(message.snapshot || {}), platform: 'Google Meet' }
      }).catch(() => {});
      sendResponse({ ok: true });
      break;
    }

    case 'VERBA_MIC_PERMISSION_GRANTED': {
      chrome.runtime.sendMessage(message).catch(() => {});
      sendResponse({ ok: true });
      break;
    }

    default:
      break;
  }
});
