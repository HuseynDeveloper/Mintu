/**
 * Mintu Chrome Extension — Background Service Worker (with Mintu Desktop Bridge Sync)
 */

const MINTU_BRIDGE_URL = "http://127.0.0.1:47892/event";

function notifyDesktop(payload) {
  fetch(MINTU_BRIDGE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

let tabDebounce = null;
function pushTabCount() {
  if (tabDebounce) clearTimeout(tabDebounce);
  tabDebounce = setTimeout(async () => {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      notifyDesktop({ type: "tabs", count: tabs.length });
    } catch {}
  }, 600);
}

chrome.tabs?.onCreated?.addListener(pushTabCount);
chrome.tabs?.onRemoved?.addListener(pushTabCount);
chrome.tabs?.onUpdated?.addListener((_id, changeInfo, tab) => {
  if (typeof changeInfo.audible === "boolean") {
    notifyDesktop({
      type: "video",
      title: tab?.title || "",
      url: tab?.url || "",
      playing: changeInfo.audible,
    });
  }
});

// Enable side panel opening on extension icon click
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error("[Mintu SW] setPanelBehavior error:", error));

// Set up Context Menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "mintu-explain-selection",
    title: 'Ask Mintu: "%s"',
    contexts: ["selection"],
  });

  chrome.contextMenus.create({
    id: "mintu-summarize-page",
    title: "Mintu: Summarize this page",
    contexts: ["page"],
  });

  chrome.contextMenus.create({
    id: "mintu-send-to-island",
    title: "Send link to Mintu Desktop Shelf",
    contexts: ["page", "link"],
  });
});

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "mintu-send-to-island") {
    notifyDesktop({
      type: "link",
      url: info.linkUrl || info.pageUrl || tab?.url || "",
      title: tab?.title || "Chrome Link",
    });
    return;
  }

  if (!tab || !tab.id) return;

  try {
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch (e) {
    console.warn("Failed to open sidePanel:", e);
  }

  if (info.menuItemId === "mintu-explain-selection" && info.selectionText) {
    setTimeout(() => {
      chrome.runtime.sendMessage({
        type: "mintu:context-action",
        action: "explain",
        text: info.selectionText,
      }).catch(() => {});
    }, 450);
  } else if (info.menuItemId === "mintu-summarize-page") {
    setTimeout(() => {
      chrome.runtime.sendMessage({
        type: "mintu:context-action",
        action: "summarize-page",
      }).catch(() => {});
    }, 450);
  }
});

// Handle messages sent from content script
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message && message.type === "mintu:context-action") {
    if (sender && sender.tab && sender.tab.id) {
      chrome.sidePanel.open({ tabId: sender.tab.id }).then(() => {
        setTimeout(() => {
          chrome.runtime.sendMessage(message).catch(() => {});
        }, 450);
      }).catch((e) => console.warn(e));
    }
  }
});
