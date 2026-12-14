const get = (id) => document.getElementById(id);
const video = get("preview");
const canvas = get("snapshot");
let stream;
let request;
let generation = 0;

export function stopSharing() {
  generation++;
  request?.abort();
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  canvas.width = canvas.height = 0;
  get("sharing").hidden = true;
  get("share").hidden = false;
  get("share").disabled = false;
  get("feedback").textContent = "";
}

function live() {
  canvas.width = canvas.height = 0;
  video.hidden = false;
  get("freeze").hidden = false;
  get("confirm").hidden = true;
  get("send").disabled = false;
  get("feedback").textContent = "";
}

get("share").onclick = async () => {
  const attempt = ++generation;
  get("share").disabled = true;
  get("feedback").textContent = "";
  try {
    const selected = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "browser", frameRate: { max: 5 } },
      audio: false,
      selfBrowserSurface: "exclude",
      surfaceSwitching: "exclude",
      monitorTypeSurfaces: "exclude",
    });
    if (attempt !== generation) {
      selected.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = selected;
    const track = stream.getVideoTracks()[0];
    if (track.getSettings().displaySurface !== "browser") {
      stopSharing();
      get("feedback").textContent =
        "Select a Chrome tab to share just the problem and editor.";
      return;
    }
    track.onended = () => {
      if (stream === selected) stopSharing();
    };
    video.srcObject = stream;
    await video.play();
    if (attempt !== generation) return;
    live();
    get("share").hidden = true;
    get("sharing").hidden = false;
  } catch {
    if (attempt !== generation) return;
    stopSharing();
    get("feedback").textContent =
      "Sharing didn’t start. Allow screen recording in your system settings and choose a Chrome tab.";
  }
};

let destination;
get("freeze").onclick = () => {
  if (!video.videoWidth || !video.videoHeight) return;
  try {
    const site = new URL(get("site").value);
    if (
      site.protocol !== "https:" &&
      !(
        site.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(site.hostname)
      )
    )
      throw new Error();
    destination = new URL("/api/screen", site.origin);
  } catch {
    get("feedback").textContent =
      "Enter an HTTPS or localhost address in Signal settings below.";
    return;
  }
  const scale = Math.min(1, 1920 / video.videoWidth, 1440 / video.videoHeight);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  video.hidden = true;
  get("freeze").hidden = true;
  get("confirm").hidden = false;
  get("destination").textContent =
    "Send this single image to " +
    destination.origin +
    " and OpenAI for a coding follow-up. Check for private information first.";
  get("feedback").textContent = "";
};

get("send").onclick = async () => {
  const controller = new AbortController();
  request = controller;
  get("send").disabled = true;
  get("feedback").textContent = "Reviewing this snapshot…";
  try {
    const image = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (controller.signal.aborted || !image) return;
    const response = await fetch(destination, {
      method: "POST",
      body: image,
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(50000)]),
    });
    const result = await response.json();
    if (controller.signal.aborted) return;
    get("feedback").textContent =
      result.feedback || result.error || "No feedback received.";
    get("send").disabled = response.ok;
  } catch {
    if (controller.signal.aborted) return;
    get("feedback").textContent =
      "Could not reach Signal. Check the server address below and make sure Signal is running.";
    get("send").disabled = false;
  }
};
get("retake").onclick = () => {
  request?.abort();
  live();
};
get("stop").onclick = stopSharing;
window.addEventListener("pagehide", stopSharing);
