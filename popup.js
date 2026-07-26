// Popup UI controller. Talks to the content script via chrome.tabs messaging.

const STATUS_EL = document.getElementById("statusValue");
const STEP_EL = document.getElementById("stepValue");
const DEBUG_EL = document.getElementById("debugToggle");
const RESTART_EL = document.getElementById("restart");
const STOP_EL = document.getElementById("stop");
const OPEN_EL = document.getElementById("open");

const SLACK_URL_MATCH = /^https:\/\/app\.slack\.com\//;

async function getActiveSlackTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && SLACK_URL_MATCH.test(tab.url || "")) return tab;
  const [anySlack] = await chrome.tabs.query({ url: "https://app.slack.com/*" });
  return anySlack || null;
}

async function send(type) {
  const tab = await getActiveSlackTab();
  if (!tab) return null;
  try {
    return await chrome.tabs.sendMessage(tab.id, { type });
  } catch {
    return null;
  }
}

async function refresh() {
  const tab = await getActiveSlackTab();
  if (!tab) {
    STATUS_EL.textContent = "Slack tab not open";
    STEP_EL.textContent = "—";
    RESTART_EL.disabled = true;
    STOP_EL.disabled = true;
    return;
  }
  RESTART_EL.disabled = false;
  STOP_EL.disabled = false;
  const res = await send("STATUS");
  if (!res) {
    STATUS_EL.textContent = "Loading…";
    STEP_EL.textContent = "—";
    return;
  }
  if (res.completed) {
    STATUS_EL.textContent = "Completed ✓";
  } else if (res.seen) {
    STATUS_EL.textContent = "In progress";
  } else {
    STATUS_EL.textContent = "Not started";
  }
  STEP_EL.textContent = res.step ? `${res.step} / 13` : "—";
  DEBUG_EL.checked = !!res.debug;
}

RESTART_EL.addEventListener("click", async () => {
  const tab = await getActiveSlackTab();
  if (!tab) {
    chrome.runtime.sendMessage({ type: "OPEN_SLACK_ONBOARDING" });
    window.close();
    return;
  }
  await chrome.tabs.update(tab.id, { active: true });
  await send("RESTART_TUTORIAL");
  window.close();
});

STOP_EL.addEventListener("click", async () => {
  await send("STOP_TUTORIAL");
  refresh();
});

OPEN_EL.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "OPEN_SLACK_ONBOARDING" });
  window.close();
});

DEBUG_EL.addEventListener("change", async () => {
  const tab = await getActiveSlackTab();
  if (!tab) return;
  await chrome.tabs.sendMessage(tab.id, {
    type: "TOGGLE_DEBUG",
    value: DEBUG_EL.checked
  }).catch(() => {});
});

document.addEventListener("DOMContentLoaded", refresh);
