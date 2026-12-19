// The widget only exchanges session controls and status. The companion handles capture.
(() => {
  const host = document.createElement("div");
  host.id = "signal-sam-widget";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      :host {all:initial;position:fixed;bottom:66px;right:18px;z-index:2147483646}
      section {display:flex;gap:6px;align-items:center;background:#121416;color:#f2f4f5;
        padding:4px;border:1px solid #414548;border-radius:28px;box-shadow:0 3px 12px #0004;
        font:13px system-ui,sans-serif;user-select:none}
      button {color:inherit;border:0;background:none;font:inherit;cursor:pointer;padding:5px}
      button:focus-visible {outline:2px solid #50ef96;border-radius:16px}
      #sam {display:flex;align-items:center;gap:8px;touch-action:none;padding:0 7px 0 0;cursor:grab}
      #face {display:grid;place-items:center;background:#50ef96;color:#06170d;
        width:32px;height:32px;border-radius:50%;font:700 18px system-ui,sans-serif}
      #label {max-width:170px;text-align:left;line-height:1.25}
      #sam[data-live=true] #face {background:#a0ffd1}
      #mic:hover,#end:hover{color:#50ef96}
      #end {margin-right:4px;font-size:18px;line-height:1}
    </style>
    <section aria-label="Signal voice coach">
      <button id="sam" title="Open Sam · Drag to move"><span id="face">S</span><span id="label" role="status">Sam</span></button>
      <button id="mic" hidden aria-keyshortcuts="Alt+Shift+M">Mic on</button>
      <button id="end" hidden aria-label="End Sam session" title="End Sam session">×</button>
    </section>`;
  const button = shadow.getElementById("sam");
  const label = shadow.getElementById("label");
  const end = shadow.getElementById("end");
  const mic = shadow.getElementById("mic");
  function toggleMic() {
    void chrome.runtime.sendMessage({ type: "sam-toggle" });
  }
  mic.onclick = (event) => {
    if (event.isTrusted) toggleMic();
  };
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        mic.hidden ||
        !host.isConnected ||
        !event.isTrusted ||
        event.isComposing ||
        !event.altKey ||
        !event.shiftKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.code !== "KeyM"
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) toggleMic();
    },
    true,
  );
  function position(x, y) {
    host.style.left =
      Math.max(0, Math.min(x, innerWidth - host.offsetWidth)) + "px";
    host.style.top =
      Math.max(0, Math.min(y, innerHeight - host.offsetHeight)) + "px";
    host.style.right = host.style.bottom = "auto";
  }
  let drag;
  let moved = false;
  button.onpointerdown = (event) => {
    if (event.button !== 0) return;
    moved = false;
    drag = {
      x: event.clientX,
      y: event.clientY,
      left: host.offsetLeft,
      top: host.offsetTop,
    };
    button.setPointerCapture(event.pointerId);
  };
  button.onpointermove = (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) moved = true;
    if (moved) position(drag.left + dx, drag.top + dy);
  };
  button.onlostpointercapture = () => {
    drag = null;
  };
  function update(status, live = false) {
    label.textContent = status;
    button.dataset.live = String(live);
    end.hidden = status === "Sam";
    if (end.hidden) mic.hidden = true;
    if (host.style.left) position(host.offsetLeft, host.offsetTop);
  }
  button.onclick = async (event) => {
    if (!event.isTrusted || (moved && event.detail)) return;
    try {
      const response = await chrome.runtime.sendMessage({ type: "sam-open" });
      if (!response?.ok) update("Try opening Sam again");
    } catch {
      update("Reload this page");
    }
  };
  end.onclick = (event) => {
    if (event.isTrusted)
      void chrome.runtime.sendMessage({
        type: mic.hidden ? "sam-end" : "sam-finish",
      });
  };
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "sam-mic") {
      mic.hidden = !message.connected;
      mic.textContent = message.muted ? "Muted" : "Mic on";
      mic.title =
        (message.muted ? "Unmute" : "Mute") + " · Option/Alt + Shift + M";
      if (host.style.left) position(host.offsetLeft, host.offsetTop);
    }
    if (message.type === "sam-state") update(message.status, message.live);
  });
  window.addEventListener("resize", () =>
    position(host.offsetLeft, host.offsetTop),
  );
  function mount() {
    if (/^\/problems\/[a-z0-9-]+(?:\/|$)/.test(location.pathname)) {
      if (!host.isConnected) document.documentElement.append(host);
    } else if (host.isConnected) {
      host.remove();
      void chrome.runtime.sendMessage({ type: "sam-end" });
    }
  }
  mount();
  window.navigation?.addEventListener("navigatesuccess", mount);
})();
