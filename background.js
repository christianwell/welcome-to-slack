// Background service worker for Welcome to Hack Club Slack extension.
// Handles popup -> content script messaging for restart/reset operations.

chrome.runtime.onInstalled.addListener(() => {
  console.log("[HackClubOnboarding] Extension installed.");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "RESTART_TUTORIAL" || message?.type === "STOP_TUTORIAL") {
    chrome.tabs.query({ url: "https://app.slack.com/*" }, (tabs) => {
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, message).catch(() => {
          // tab may not have content script loaded yet
        });
      }
      sendResponse({ ok: true, tabs: tabs.length });
    });
    return true; // async response
  }
  if (message?.type === "FETCH_URL") {
    fetch(message.url)
      .then((r) => r.text())
      .then((html) => sendResponse({ ok: true, html }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
  if (message?.type === "OPEN_SLACK_ONBOARDING") {
    chrome.tabs.create({
      url: "https://app.slack.com/client/E09V59WQY1E/C0A9PMV58R5"
    });
    sendResponse({ ok: true });
    return true;
  }
});
