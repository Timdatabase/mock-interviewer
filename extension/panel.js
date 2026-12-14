import { stopSharing } from "./screen.js";
import { hintSteps, nextPracticeStep } from "./coaching.mjs";

const get = (id) => document.getElementById(id);
const currentWindow = await chrome.windows.getCurrent();
const key = "signal.round." + currentWindow.id;
const windows = await chrome.windows.getAll();
const openRounds = new Set(windows.map((win) => "signal.round." + win.id));
for (const saved of Object.keys(localStorage)) {
  if (saved.startsWith("signal.round.") && !openRounds.has(saved))
    localStorage.removeItem(saved);
}
let round = JSON.parse(localStorage.getItem(key) || "null");
let slug = "";
let timer;

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(round));
    get("error").textContent = "";
  } catch {
    get("error").textContent =
      "Could not save this round. Keep the panel open to retain your work.";
  }
}

async function detectProblem() {
  const [tab] = await chrome.tabs.query({
    active: true,
    windowId: currentWindow.id,
  });
  if (round) return;
  const match =
    /^https:\/\/(?:www\.)?leetcode\.com\/problems\/([a-z0-9-]{1,150})(?:[/?#]|$)/.exec(
      tab?.url ?? "",
    );
  slug = match?.[1] ?? "";
  if (!get("subject").dataset.edited)
    get("subject").value = slug.replaceAll("-", " ");
  get("status").textContent = slug
    ? "LeetCode problem detected. Edit the title if needed."
    : "Enter a title or open Signal on a LeetCode problem.";
}

function clock(seconds) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function tick() {
  const elapsed = Math.floor((Date.now() - round.start) / 1000);
  get("remaining").textContent = clock(
    Math.max(0, round.minutes * 60 - elapsed),
  );
}

function renderHint() {
  get("hint").textContent =
    hintSteps[round.hints]?.label ?? "All hints revealed";
  get("hint").disabled = round.hints >= hintSteps.length;
  get("prompt").textContent = hintSteps[round.hints - 1]?.fallback ?? "";
}

function render() {
  clearInterval(timer);
  get("setup").hidden = Boolean(round);
  get("liveStart").hidden = Boolean(round);
  get("round").hidden = !round;
  if (!round) {
    void detectProblem();
    return;
  }
  get("title").textContent = round.title;
  get("work").hidden = Boolean(round.end);
  get("review").hidden = !round.end;
  if (!round.end) {
    get("approach").value = round.approach;
    get("tests").value = round.tests;
    renderHint();
    tick();
    timer = setInterval(tick, 1000);
    return;
  }
  get("elapsed").textContent =
    "Time spent · " +
    clock(Math.max(0, Math.floor((round.end - round.start) / 1000)));
  const entries = [];
  if (round.approach.trim())
    entries.push({
      kind: "approach",
      label: "Your approach",
      detail: round.approach,
    });
  for (const hint of hintSteps.slice(0, round.hints))
    entries.push({ kind: "hint", label: hint.label, detail: hint.fallback });
  if (round.tests.trim())
    entries.push({
      kind: "test",
      label: "Test observations",
      detail: round.tests,
    });
  get("notes").replaceChildren();
  for (const entry of entries) {
    const heading = document.createElement("h3");
    heading.textContent = entry.label;
    const body = document.createElement("p");
    body.textContent = entry.detail;
    get("notes").append(heading, body);
  }
  get("next").textContent = nextPracticeStep(entries);
}

get("subject").oninput = () => {
  get("subject").dataset.edited = "true";
};
get("setup").onsubmit = (event) => {
  event.preventDefault();
  round = {
    title: get("subject").value.trim() || "Coding practice",
    slug,
    start: Date.now(),
    minutes: Number(get("duration").value),
    hints: 0,
    approach: "",
    tests: "",
  };
  save();
  render();
};
for (const field of ["approach", "tests"]) {
  get(field).oninput = () => {
    round[field] = get(field).value;
    save();
  };
}
get("hint").onclick = () => {
  round.hints++;
  save();
  renderHint();
};
get("end").onclick = () => {
  stopSharing();
  round.end = Date.now();
  save();
  render();
};
get("reset").onclick = () => {
  localStorage.removeItem(key);
  round = null;
  delete get("subject").dataset.edited;
  get("setup").reset();
  get("notes").replaceChildren();
  get("approach").value = get("tests").value = "";
  render();
};

get("site").value = localStorage.getItem("signal.site") || get("site").value;
async function launch(compact) {
  get("launchError").textContent = "";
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
    const url = new URL("/companion", site.origin);
    const problem = round?.slug ?? slug;
    if (problem) url.searchParams.set("problem", problem);
    localStorage.setItem("signal.site", site.origin);
    if (compact)
      await chrome.windows.create({
        url: url.href,
        type: "popup",
        width: 460,
        height: 780,
      });
    else await chrome.tabs.create({ url: url.href });
  } catch {
    get("launchError").textContent =
      "Could not open Signal. Check the HTTPS or localhost address.";
  }
}
get("startVoice").onclick = () => launch(true);
get("liveSam").onclick = () => {
  stopSharing();
  void launch(true);
};
get("window").onclick = () => launch(true);
get("tab").onclick = () => launch(false);
chrome.tabs.onActivated.addListener(() => {
  if (!round) void detectProblem();
});
chrome.tabs.onUpdated.addListener((_, change) => {
  if (!round && change.url) void detectProblem();
});
render();
