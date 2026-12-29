// Verba background service worker (Manifest V3)
// Opens Chrome's Side Panel on toolbar click (Muse-style), tracks badge count,
// and relays messages between the Google Meet content script and the Side Panel.

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {});
  }
  chrome.action.setBadgeBackgroundColor({ color: '#1F6F5C' });
});

chrome.runtime.onStartup.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {});
  }
});

// Keep track of open panel state & latest session counters for the Meet pill
let panelState = {
  active: false,
  mode: 'mic',
  count: 0
};

function broadcastToMeetTabs(msg) {
  chrome.tabs.query({ url: 'https://meet.google.com/*' }, (tabs) => {
    for (const tab of tabs || []) {
      chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
    }
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  switch (message.type) {
    case 'VERBA_PANEL_STATE': {
      panelState = {
        active: !!message.active,
        mode: message.mode || 'mic',
        count: Number(message.count || 0)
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
        return true; // async response
      }
      sendResponse({ ok: false });
      break;
    }

    case 'VERBA_GET_STATUS': {
      sendResponse(panelState);
      break;
    }

    case 'VERBA_MEET_CAPTION': {
      // Relay straight to any open Side Panel listener
      chrome.runtime.sendMessage(message).catch(() => {});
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
