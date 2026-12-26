// Background service worker (Manifest V3)
// Captures the active tab on icon click or shortcut and opens SnapFrame Studio locally.

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab || !tab.windowId) {
    chrome.tabs.create({ url: chrome.runtime.getURL("studio.html") });
    return;
  }

  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "png",
    });

    const payload = {
      imageDataUrl: dataUrl,
      pageUrl: tab.url || "https://example.com",
      pageTitle: tab.title || "Screenshot",
      capturedAt: Date.now(),
    };

    if (chrome.storage.session) {
      await chrome.storage.session.set({ latestCapture: payload });
    } else {
      await chrome.storage.local.set({ latestCapture: payload });
    }

    chrome.tabs.create({ url: chrome.runtime.getURL("studio.html") });
  } catch (err) {
    // Restricted chrome:// or extension store pages cannot be captured; open Studio for upload/paste
    chrome.tabs.create({
      url: chrome.runtime.getURL("studio.html?notice=restricted"),
    });
  }
});
