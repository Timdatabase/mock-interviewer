const companion = new URL(
  "/companion",
  chrome.runtime.getManifest().homepage_url,
);
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

// Pair each problem tab with its own compact companion across worker restarts.
async function report(tabId, status, live = false) {
  await chrome.tabs
    .sendMessage(tabId, { type: "sam-state", status, live })
    .catch(() => {});
}

async function handle(message, tab) {
  const sessions = await chrome.storage.session.get(null);
  if (message.type === "sam-status" || message.type === "sam-mic") {
    const entry = Object.entries(sessions).find(
      ([, s]) => s.companion === tab.id,
    );
    if (!entry || tab.url?.split("?")[0] !== companion.href) return;
    const [key, s] = entry;
    if (message.status === "View review")
      await chrome.storage.session.set({ [key]: { ...s, returned: false } });
    if (message.type === "sam-mic") {
      await chrome.tabs.sendMessage(s.source, message);
      return;
    }
    await report(s.source, message.status, message.live);
    if (message.live && !s.returned) {
      await chrome.storage.session.set({ [key]: { ...s, returned: true } });
      await chrome.windows.update(s.window, { focused: true });
      await chrome.tabs.update(s.source, { active: true });
    }
    return;
  }
  const key = String(tab.id);
  const session = sessions[key];
  if (message.type === "sam-toggle" && session) {
    await chrome.tabs.sendMessage(session.companion, { type: "sam-toggle" });
    return;
  }
  if (message.type === "sam-finish" && session) {
    await chrome.tabs.sendMessage(session.companion, { type: "sam-finish" });
    const popup = await chrome.tabs.get(session.companion);
    await chrome.windows.update(popup.windowId, { focused: true });
    return;
  }
  if (message.type === "sam-end") {
    if (session) await chrome.tabs.remove(session.companion).catch(() => {});
    await report(tab.id, "Sam");
    return;
  }
  const problem =
    /^https:\/\/(?:www\.)?leetcode\.com\/problems\/([a-z0-9-]+)/.exec(
      tab.url || "",
    );
  if (!problem || message.type !== "sam-open") return;
  if (session) {
    const popup = await chrome.tabs.get(session.companion).catch(() => null);
    if (popup) {
      await chrome.windows.update(popup.windowId, { focused: true });
      return;
    }
  }
  const popup = await chrome.windows.create({
    url: companion.href + "?widget=1&problem=" + problem[1],
    type: "popup",
    width: 390,
    height: 500,
  });
  await chrome.storage.session.set({
    [key]: {
      source: tab.id,
      window: tab.windowId,
      companion: popup.tabs[0].id,
    },
  });
  await report(tab.id, "Open voice controls");
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!sender.tab || sender.frameId !== 0) return;
  handle(message, sender.tab).then(
    () => respond({ ok: true }),
    () => respond({ ok: false }),
  );
  return true;
});

chrome.tabs.onRemoved.addListener(async (id) => {
  const sessions = await chrome.storage.session.get(null);
  for (const [key, s] of Object.entries(sessions)) {
    if (s.source !== id && s.companion !== id) continue;
    await chrome.storage.session.remove(key);
    if (s.source === id) await chrome.tabs.remove(s.companion).catch(() => {});
    else await report(s.source, "Sam");
  }
});
