if (
  location.origin ===
    new URL(chrome.runtime.getManifest().homepage_url).origin &&
  location.pathname === "/companion" &&
  new URL(location.href).searchParams.get("widget") === "1"
) {
  window.addEventListener("signal-mic", (event) => {
    const { connected, muted } = event.detail || {};
    void chrome.runtime.sendMessage({
      type: "sam-mic",
      connected: connected === true,
      muted: muted === true,
    });
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "sam-finish")
      window.dispatchEvent(new Event("signal-finish"));
    if (message.type === "sam-toggle")
      window.dispatchEvent(new Event("signal-toggle-mic"));
  });
  window.addEventListener("signal-status", (event) => {
    const { status, live, review } = event.detail || {};
    if (typeof status === "string" && status.length <= 50)
      void chrome.runtime.sendMessage({
        type: "sam-status",
        status,
        live: live === true,
        review: review === true,
      });
  });
}
