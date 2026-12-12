const title = document.querySelector("#title");
const status = document.querySelector("#status");
const open = document.querySelector("#open");
const web = document.querySelector("#web");
const leetcodeProblem =
  /^https?:\/\/(?:www\.)?leetcode\.com\/problems\/([a-z0-9-]+)\/?/i;

async function activeTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  return tab;
}

async function update() {
  const tab = await activeTab();
  const match = leetcodeProblem.exec(tab?.url ?? "");
  open.disabled = !match;
  title.textContent = match
    ? match[1].replaceAll("-", " ")
    : "Open a LeetCode problem";
  status.textContent = match
    ? "Practice beside the problem. Signal only receives context you choose to share."
    : "Navigate to a LeetCode problem, then open Signal from the extension button.";
  const base = new URL(web.href);
  base.search = "";
  base.searchParams.set("problem", match?.[1] ?? "");
  web.href = base.href;
}

open.addEventListener("click", async () => {
  const tab = await activeTab();
  const match = leetcodeProblem.exec(tab?.url ?? "");
  if (!match) return update();
  const base = new URL(web.href);
  base.search = "";
  base.searchParams.set("problem", match[1]);
  await chrome.tabs.create({ url: base.href });
});

chrome.tabs.onActivated.addListener(update);
chrome.tabs.onUpdated.addListener((_, change) => {
  if (change.url) update();
});
update();
