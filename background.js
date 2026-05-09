// background.js
chrome.runtime.onInstalled.addListener(async () => {
  try {
    const data = await chrome.storage.local.get(['pinned', 'recents', 'preferences', 'usage']);
    
    const initData = {};
    if (!data.pinned) initData.pinned = [];
    if (!data.recents) initData.recents = [];
    if (!data.preferences) initData.preferences = { defaultCategory: "learning", autoInject: false };
    if (!data.usage) initData.usage = {};
    
    if (Object.keys(initData).length > 0) {
      await chrome.storage.local.set(initData);
    }
  } catch (error) {
    console.error("Initialization error:", error);
  }
});

chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});
