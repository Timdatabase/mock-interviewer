const title = document.querySelector("#title");
const message = document.querySelector("#status");
const launch = document.querySelector("#open");
const web = document.querySelector("#web");
const leetcodeProblem =
  /^https?:\/\/(?:www\.)?leetcode\.com\/problems\/([a-z0-9-]+)\/?/i;

async function activeTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  return tab;
}

async function update() {
  const tab = await activeTab();
  const match = leetcodeProblem.exec(tab?.url ?? "");
  launch.disabled = !match;
  title.textContent = match
    ? match[1]
        .replaceAll("-", " ")
        .replace(/^./, (letter) => letter.toUpperCase())
    : "Open a LeetCode problem";
  message.textContent = match
    ? "Practice beside the problem. Signal only receives context you choose to share."
    : "Navigate to a LeetCode problem, then open Signal from the extension button.";
}

launch.addEventListener("click", async () => {
  const tab = await activeTab();
  const match = leetcodeProblem.exec(tab?.url ?? "");
  if (!match) return update();
  const base = new URL(web.href);
  base.search = "";
  base.searchParams.set("problem", match[1]);
  try {
    if (
      document.querySelector('input[name="layout"]:checked').value === "window"
    ) {
      await chrome.windows.create({
        url: base.href,
        type: "popup",
        width: 460,
        height: 780,
      });
    } else {
      await chrome.tabs.create({ url: base.href });
    }
  } catch {
    message.textContent = "Could not open the notebook. Try a new tab.";
  }
});

chrome.tabs.onActivated.addListener(update);
chrome.tabs.onUpdated.addListener((_, change) => {
  if (change.url) update();
});
update();
