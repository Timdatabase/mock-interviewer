if (new URL(location.href).searchParams.get("widget") === "1") {
  window.addEventListener("signal-status", (event) => {
    const { status, live } = event.detail || {};
    if (typeof status === "string" && status.length <= 50)
      void chrome.runtime.sendMessage({
        type: "sam-status",
        status,
        live: live === true,
      });
  });
}
