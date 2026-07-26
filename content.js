(function () {
  "use strict";
  console.log("[HC] content.js loaded, readyState:", document.readyState);

  // ── Storage keys ────────────────────────────────────────────────
  const HC_GUIDE_SEEN = "hc_guide_seen";
  const HC_GUIDE_COMPLETED = "hc_guide_completed";
  const HC_GUIDE_STEP = "hc_guide_step";
  const HC_GUIDE_SUBSTEP = "hc_guide_substep";
  const HC_DEBUG = "hc_debug";

  // ── Config ──────────────────────────────────────────────────────
  // Set DISABLED_STEPS to skip certain steps (e.g. [2, 7]).
  // The tour skips them entirely and re-numbers the progress indicator.
  const DISABLED_STEPS = [];

  // ── Constants ───────────────────────────────────────────────────
  const WORKSPACE_ID = "E09V59WQY1E";
  const ONBOARDING_CHANNEL = "C0A9PMV58R5";
  const HELP_CHANNEL = "C07TM4C0AQ5";
  const LOUNGE_CHANNEL = "C0266FRGV";
  const EPS_CONDUIT_CHANNEL = "C0A2BPB7202";
  const CHRISTIAN_USER_ID = "U0938MZG8Q6";
  const CHRISTIAN_DM_ID = "D0BFBRKG77T";
  const CHANNEL_NAMES = {
    [HELP_CHANNEL]: "help",
    [LOUNGE_CHANNEL]: "lounge",
    [EPS_CONDUIT_CHANNEL]: "eps-conduit",
    [ONBOARDING_CHANNEL]: "welcome-to-hack-club",
    [CHRISTIAN_DM_ID]: "christian",
  };

  const URLS = {
    welcome: `https://app.slack.com/client/${WORKSPACE_ID}/${ONBOARDING_CHANNEL}`,
    help: `https://app.slack.com/client/${WORKSPACE_ID}/${HELP_CHANNEL}`,
    lounge: `https://app.slack.com/client/${WORKSPACE_ID}/${LOUNGE_CHANNEL}`,
    epsConduit: `https://app.slack.com/client/${WORKSPACE_ID}/${EPS_CONDUIT_CHANNEL}`,
    christianDM: `https://app.slack.com/client/${WORKSPACE_ID}/${CHRISTIAN_DM_ID}`,
    conduct: "https://hackclub.com/conduct/",
  };

  // ── Helpers ─────────────────────────────────────────────────────

  function assetUrl(path) {
    if (window.__hcTestMode) return path;
    try {
      return chrome.runtime.getURL(path);
    } catch (e) {
      return path;
    }
  }

  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function channelIdFromUrl(url) {
    const m = (url || location.href).match(/\/client\/[A-Z0-9]+\/(C[A-Z0-9]+)/);
    return m ? m[1] : null;
  }

  function mentionsChristian(text) {
    const lower = text.toLowerCase();
    return lower.includes("christian") || lower.includes("(cin)");
  }

  function isInChristianDM() {
    if (location.href.includes("/" + CHRISTIAN_DM_ID)) return true;
    const m = location.href.match(/\/client\/[A-Z0-9]+\/(D[A-Z0-9]+)/);
    if (!m) return false;
    // Modern Slack: composer textbox with aria-label "Message to <name>"
    const composer =
      document.querySelector('[role="textbox"][aria-label*="Message to "]') ||
      document.querySelector('[data-qa="message_input"]');
    if (composer) {
      const label = composer.getAttribute("aria-label") || "";
      if (mentionsChristian(label)) return true;
    }
    const header = document.querySelector(
      '.p-message_pane__foreword h2, ' +
        '[data-qa="message_pane"] h2, ' +
        '.c-message_list h2, ' +
        '.p-channel_name__text, ' +
        '[data-qa="channel_name"], ' +
        '.p-message_pane__header h2, ' +
        '.p-message_pane__header_name, ' +
        // Modern Slack: conversation header button
        '[aria-label*="Conversation details for"]'
    );
    if (header && mentionsChristian(header.textContent)) return true;
    return false;
  }

  function isInSidebar(el) {
    if (!el || !el.closest) return false;
    // Fast path: if element has the channel-id attribute, it's sidebar
    if (el.closest("[data-qa-channel-sidebar-channel-id]")) return true;
    const forbidden = [
      ".p-workspace__primary_view",
      ".c-message_kit__message",
      ".c-message_list",
      '[data-qa="message_pane"]',
      '[data-qa="slack_kit_list"]',
      ".p-rich_text_section",
      ".ql-editor",
      ".c-texty_input",
    ];
    for (const sel of forbidden) {
      if (el.closest(sel)) return false;
    }
    const sidebar = el.closest(
      ".p-channel_sidebar, " +
        '[data-qa="channel-sidebar"], ' +
        '[data-qa="channel_sidebar"], ' +
        ".p-channel_sidebar__static_list, " +
        "nav.p-channel_sidebar, " +
        ".p-workspace__sidebar, " +
        '[role="tree"], ' +
        ".p-channel_sidebar__channel, " +
        ".c-virtual_list__scroll_container"
    );
    return !!sidebar;
  }

  function findSidebarChannel(channelId, { timeout = 8000 } = {}) {
    return new Promise((resolve) => {
      const sel = [
        `[data-qa-channel-sidebar-channel-id="${channelId}"]`,
        `div[role="treeitem"][data-qa-channel-sidebar-channel-id="${channelId}"]`,
        `div[role="listitem"][data-qa-channel-sidebar-channel-id="${channelId}"]`,
        `a[href*="/${channelId}"]`,
      ].join(", ");
      const channelName = CHANNEL_NAMES[channelId];
      const start = Date.now();

      function poll() {
        // Try attribute/link selectors first
        const all = document.querySelectorAll(sel);
        for (const el of all) {
          if (isInSidebar(el)) {
            console.log("[HC] glowChannel applied:", el);
            resolve(el);
            return;
          }
        }
        // Fallback: search treeitems for data attribute or link
        const items = document.querySelectorAll(
          '[role="treeitem"], [role="listitem"]'
        );
        for (const item of items) {
          if (item.matches(`[data-qa-channel-sidebar-channel-id="${channelId}"]`)) {
            if (isInSidebar(item)) {
              console.log("[HC] glowChannel applied (treeitem):", item);
              resolve(item);
              return;
            }
          }
          const link = item.querySelector(`a[href*="/${channelId}"]`);
          if (link && isInSidebar(item)) {
            console.log("[HC] glowChannel applied (link):", item);
            resolve(item);
            return;
          }
        }
        // Text-based fallback for modern Slack (no data-qa attribute on treeitems)
        if (channelName) {
          const escaped = channelName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const wordBoundary = new RegExp("\\b" + escaped + "\\b", "i");
          for (const item of items) {
            const ariaLabel = item.getAttribute("aria-label");
            const label = ariaLabel ? ariaLabel.toLowerCase() : "";
            const text = item.textContent ? item.textContent.trim().toLowerCase() : "";
            if (wordBoundary.test(label) || wordBoundary.test(text)) {
              if (isInSidebar(item)) {
                console.log("[HC] glowChannel applied (text: " + channelName + "):", item);
                resolve(item);
                return;
              }
            }
          }
        }
        if (Date.now() - start < timeout) {
          setTimeout(poll, 200);
        } else {
          console.warn("[HC] findSidebarChannel: " + channelId + " not found");
          resolve(null);
        }
      }
      poll();
    });
  }

  async function waitForElement(selector, { timeout = 10000, interval = 200 } = {}) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const el =
        typeof selector === "string"
          ? document.querySelector(selector)
          : selector();
      if (el) return el;
      await new Promise((r) => setTimeout(r, interval));
    }
    return null;
  }

  async function waitForChannelNav(channelId, { timeout = 60000 } = {}) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (channelIdFromUrl(location.href) === channelId) {
        console.log("[HC] waitForChannelNav detected channel " + channelId);
        return true;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    console.warn("[HC] waitForChannelNav TIMEOUT for " + channelId);
    return false;
  }

  async function waitForUserDM(timeout = 30000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      // 1. Delegate to isInChristianDM (handles URL, composer, header)
      if (isInChristianDM()) {
        console.log("[HC] waitForUserDM: detected Christian DM");
        return true;
      }
      // 2. Modern Slack: composer textbox
      const composer =
        document.querySelector('[role="textbox"][aria-label*="Message to "]') ||
        document.querySelector('[data-qa="message_input"]');
      if (composer) {
        const label = composer.getAttribute("aria-label") || "";
        if (mentionsChristian(label)) {
          console.log("[HC] waitForUserDM: detected Christian DM via composer label");
          return true;
        }
      }
      // 3. DM header (any element mentioning Christian in the conversation header)
      const header =
        document.querySelector('[aria-label*="Conversation details for"]') ||
        document.querySelector(
          '.p-message_pane__foreword h2, ' +
            '[data-qa="message_pane"] h2, ' +
            '.c-message_list h2, ' +
            '.p-channel_name__text, ' +
            '[data-qa="channel_name"], ' +
            '.p-message_pane__header h2, ' +
            '.p-message_pane__header_name'
        );
      if (header && mentionsChristian(header.textContent)) {
        console.log("[HC] waitForUserDM: detected Christian DM via header");
        return true;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    console.warn("[HC] waitForUserDM TIMEOUT");
    return false;
  }

  function getMessageCount() {
    // Modern Slack virtualized DOM renders [role="listitem"] as siblings
    // of [role="list"], so querySelectorAll on the list finds nothing.
    // Count all [role="listitem"] globally, excluding our injected tooltip.
    const allItems = document.querySelectorAll('[role="listitem"]');
    const root = document.getElementById("hc-onboarding-root");
    let count = 0;
    for (const item of allItems) {
      if (!root || !root.contains(item)) {
        count++;
      }
    }
    if (count > 0) return count;
    // Legacy fallbacks (pre-virtualized Slack)
    const container = document.querySelector(
      '.c-message_list, [data-qa="message_pane"] .c-virtual_list__body'
    );
    if (!container) return 0;
    return container.querySelectorAll(
      '[data-qa="message_container"], .c-message_kit__message'
    ).length;
  }

  async function waitForUserMessage(timeout = 180000) {
    const start = Date.now();
    const initialCount = getMessageCount();
    while (Date.now() - start < timeout) {
      if (!isInChristianDM()) {
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      if (getMessageCount() > initialCount) {
        console.log("[HC] waitForUserMessage: user sent a message");
        return true;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    console.warn("[HC] waitForUserMessage TIMEOUT");
    return false;
  }

  async function waitForAnyMessage(timeout = 180000) {
    const start = Date.now();
    const initialCount = getMessageCount();
    while (Date.now() - start < timeout) {
      if (getMessageCount() > initialCount) {
        console.log("[HC] waitForAnyMessage: user sent a message");
        return true;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    console.warn("[HC] waitForAnyMessage TIMEOUT");
    return false;
  }

  // Slack's composer is a Quill editor. The editable surface (.ql-editor)
  // is far more stable than the surrounding wrappers, and its accessible
  // name often comes from aria-labelledby rather than aria-label — so we
  // target the editable element directly with prioritized fallbacks and a
  // visibility check (to skip hidden/thread/other composers).
  // Optional `scope` restricts the search to a subtree (e.g. the open thread
  // panel), so we read the thread reply composer rather than the main one —
  // both are present in the DOM at the same time when a thread is open.
  function getComposerEl(scope) {
    const root = scope || document;
    const selectors = [
      '[data-qa="message_input"] .ql-editor[contenteditable="true"]',
      '.p-message_input_container .ql-editor[contenteditable="true"]',
      '.ql-editor[contenteditable="true"][role="textbox"]',
      '.ql-editor[contenteditable="true"]',
      '[data-qa="message_input"] [role="textbox"]',
      '[role="textbox"][aria-label*="Message"]',
      '[role="textbox"][aria-label*="reply" i]',
      '[contenteditable="true"][role="textbox"]',
    ];
    for (const sel of selectors) {
      const candidates = root.querySelectorAll(sel);
      for (const el of candidates) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 100 && rect.height > 15) return el;
      }
    }
    return null;
  }

  function getComposerText(scope) {
    const box = getComposerEl(scope);
    if (!box) return null; // null => composer not found (yet)
    return (box.innerText || box.textContent || "")
      .replace(/\u00a0/g, " ")
      .replace(/\u200b/g, "")
      .trim();
  }

  // Finds the open thread side panel (flexpane), validating that it actually
  // contains a composer or reply UI so we don't match the sidebar "Threads"
  // item or an unrelated flexpane (e.g. a canvas).
  function findThreadPane() {
    // Current Slack exposes a stable accessible name on the thread reply
    // textbox even when the surrounding flexpane has no thread-specific
    // class or data-qa attribute. Start there and walk up to the panel.
    for (const box of document.querySelectorAll(
      '[role="textbox"][aria-label*="reply to thread" i], ' +
        '[role="textbox"][aria-label*="reply" i]'
    )) {
      const rect = box.getBoundingClientRect();
      if (rect.width <= 100 || rect.height <= 15) continue;
      const pane = box.closest(
        '[role="dialog"], [data-qa="thread_sidebar"], ' +
          '[data-qa="thread_flexpane"], .p-flexpane, ' +
          '.c-thread_flexpane, .p-threads_flexpane'
      );
      if (pane) return pane;
    }

    const groups = [
      '[data-qa="thread_sidebar"]',
      '[data-qa="thread_flexpane"]',
      '[data-qa*="thread"][data-qa*="pane"]',
      '.c-thread_flexpane',
      '.p-threads_flexpane',
      '[role="tabpanel"][aria-label*="thread" i]',
      '.p-flexpane',
      '[aria-label*="thread" i]',
    ];
    for (const sel of groups) {
      const candidates = document.querySelectorAll(sel);
      for (const el of candidates) {
        if (el.getBoundingClientRect().width <= 0) continue;
        if (
          el.querySelector('.ql-editor[contenteditable="true"]') ||
          el.querySelector('[role="textbox"][aria-label*="reply" i]')
        ) {
          return el;
        }
      }
    }
    return null;
  }

  function isSendEnter(e) {
    return (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.isComposing
    );
  }

  // Reliably detects that *this* user sent a message. Primary signal: a
  // plain Enter keydown in the composer while it has text, confirmed by the
  // composer clearing shortly after (Slack sends on Enter, newline on
  // Shift+Enter). Also handles the Send button via a text→empty transition.
  // Event-driven + polling fallback — independent of channel busyness and
  // the virtualized message list, unlike global message counts.
  // `getScope` (optional) returns the subtree to watch — pass `findThreadPane`
  // to detect a reply sent in the thread composer specifically.
  function waitForComposerSend(timeout = 180000, getScope = null) {
    return new Promise((resolve) => {
      let done = false;
      let hadText = false;
      let pendingText = "";

      const scope = () => (getScope ? getScope() || undefined : undefined);

      function finish(result) {
        if (done) return;
        done = true;
        clearInterval(poll);
        clearTimeout(timer);
        document.removeEventListener("keydown", onKeyDown, true);
        resolve(result);
      }

      function onKeyDown(e) {
        if (!isSendEnter(e)) return;
        const s = scope();
        const box = getComposerEl(s);
        if (!box) return;
        const target = e.target && e.target.closest && e.target.closest(
          '.ql-editor[contenteditable="true"], [contenteditable="true"][role="textbox"]'
        );
        if (!target) return;
        // When scoped (thread reply), the send must originate inside the scope.
        if (s && !s.contains(target)) return;
        const text = getComposerText(s);
        if (!text) return;
        // Enter pressed with text present → treat as a send. Confirm the
        // composer clears (guards against Shift+Enter/newline edge cases
        // that keep text around).
        pendingText = text;
        setTimeout(() => {
          const after = getComposerText(s);
          if (!after || after !== pendingText) {
            console.log("[HC] waitForComposerSend: Enter send detected");
            finish(true);
          }
        }, 200);
      }

      // Polling fallback: detects Send-button clicks (text → empty).
      const poll = setInterval(() => {
        const text = getComposerText(scope());
        if (text === null) return; // composer not found yet
        if (text.length > 0) {
          hadText = true;
        } else if (hadText) {
          console.log("[HC] waitForComposerSend: composer cleared after typing → sent");
          finish(true);
        }
      }, 250);

      const timer = setTimeout(() => {
        console.warn("[HC] waitForComposerSend TIMEOUT");
        finish(false);
      }, timeout);

      document.addEventListener("keydown", onKeyDown, true);
    });
  }

  async function waitForThreadPanel(timeout = 60000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (findThreadPane()) {
        console.log("[HC] waitForThreadPanel: detected thread panel");
        return true;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    console.warn("[HC] waitForThreadPanel TIMEOUT");
    return false;
  }

  // Returns the last real message row in the main conversation list
  // (excluding our own injected overlay nodes).
  function getLatestMessageEl() {
    const root = document.getElementById("hc-onboarding-root");
    const threadPane = findThreadPane();
    const links = document.querySelectorAll('a[href*="/archives/"]');
    let last = null;
    for (const link of links) {
      const el = link.closest(
        '[data-qa="message_container"], .c-message_kit__message, ' +
          '.c-message_kit__background, [role="listitem"]'
      );
      if (!el) continue;
      if (root && root.contains(el)) continue;
      if (threadPane && threadPane.contains(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && r.top < window.innerHeight) last = el;
    }
    return last;
  }

  // Slack renders the per-message action toolbar (which holds the
  // "Reply in thread" button) only while the row is hovered. Dispatching
  // native pointer/mouse events makes React mount it so we can spotlight it.
  function revealMessageActions(msgEl) {
    if (!msgEl) return;
    const r = msgEl.getBoundingClientRect();
    const opts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: r.left + Math.min(40, r.width / 2),
      clientY: r.top + r.height / 2,
    };
    ["pointerover", "pointerenter", "mouseover", "mouseenter", "mousemove"].forEach(
      (type) => {
        try {
          msgEl.dispatchEvent(
            type.startsWith("pointer")
              ? new PointerEvent(type, opts)
              : new MouseEvent(type, opts)
          );
        } catch (e) {}
      }
    );
  }

  // Finds the visible "Reply in thread" button in a message's hover toolbar.
  function findThreadButton(scope) {
    const sel =
      '[data-qa="start_thread"], ' +
      'button[aria-label*="reply in thread" i], ' +
      'button[aria-label*="reply to thread" i], ' +
      'button[aria-label*="start a thread" i], ' +
      'button[aria-label*="start thread" i]';
    for (const b of (scope || document).querySelectorAll(sel)) {
      const r = b.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return b;
    }
    return null;
  }

  function isReactionEl(el) {
    const label = (el.getAttribute && el.getAttribute("aria-label")) || "";
    const qa = (el.getAttribute && el.getAttribute("data-qa")) || "";
    // The hover toolbar's picker is an action, not an added reaction. It is
    // mounted only after hover, so treating it as a reaction falsely advances
    // the tour before the user chooses an emoji.
    if (/^add reaction/i.test(label)) return false;
    if (/reaction|reacted/i.test(label)) return true;
    if (/reaction/i.test(qa)) return true;
    return el.classList && (
      el.classList.contains("c-reaction") ||
      el.classList.contains("c-reaction_bar") ||
      el.classList.contains("c-emoji_reactions")
    );
  }

  async function waitForReaction(timeout = 120000) {
    const start = Date.now();
    // Baseline: reactions that already exist when we start watching so we
    // only fire on a newly-added one.
    const sel =
      '.c-reaction, .c-reaction_bar, .c-emoji_reactions, ' +
      '[data-qa="reaction"], [data-qa="reaction_count"], ' +
      '[data-qa*="reaction" i], [aria-label*="reaction" i], ' +
      '[aria-label*="reacted" i]';
    const seen = new Set();
    document.querySelectorAll(sel).forEach((el) => {
      if (isReactionEl(el)) seen.add(el);
    });
    while (Date.now() - start < timeout) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        if (!isReactionEl(el)) continue;
        if (!seen.has(el)) {
          console.log("[HC] waitForReaction: detected reaction");
          return true;
        }
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    console.warn("[HC] waitForReaction TIMEOUT");
    return false;
  }

  function matchesSearchResult(el, name) {
    const text = el.textContent.toLowerCase();
    // Never match the current user's own result (contains "(you)")
    if (text.includes("(you)")) return false;
    // Never match search action items ("Show results for:", "Search for:")
    if (text.includes("show results for") || text.includes("search for:")) return false;

    const lower = name.toLowerCase();
    const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wordBoundary = new RegExp("\\b" + escaped + "\\b", "i");

    // Prefer aria-label matching: format is "<display name>, <type>"
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel) {
      const al = ariaLabel.toLowerCase();
      // Only match actual Direct Message or Channel results, not search actions
      if (al.endsWith(", direct message") || al.endsWith(", channel")) {
        const displayName = al.split(",")[0].trim();
        if (wordBoundary.test(displayName)) return true;
      }
    }

    // Fallback to text content with word-boundary match
    if (wordBoundary.test(text)) return true;
    // Final fallback: substring match
    return text.includes(lower);
  }

  async function findSearchResultUser(name, { timeout = 30000 } = {}) {
    return waitForElement(
      () => {
        // Try known QA / class selectors first
        const items = document.querySelectorAll(
          '[data-qa="search_result_user"], ' +
            '.c-search__result, ' +
            '.c-search_autocomplete__item, ' +
            '[data-qa="search_autocomplete_result"]'
        );
        for (const item of items) {
          if (matchesSearchResult(item, name)) {
            return item;
          }
        }
        // Fallback: search suggestions listbox (modern Slack search)
        const listbox = document.querySelector(
          '[role="listbox"][aria-label="Suggestions"]'
        );
        if (listbox) {
          const options = listbox.querySelectorAll('[role="option"]');
          for (const opt of options) {
            if (matchesSearchResult(opt, name)) {
              return opt;
            }
          }
        }
        // Broader fallback: any role=option in any search-related container
        const searchContainer = document.querySelector(
          '[data-qa="search_container"], ' +
            '[data-qa="search_dialog"], ' +
            '.c-search__dialog, ' +
            '#search-dialog'
        );
        if (searchContainer) {
          const opts = searchContainer.querySelectorAll('[role="option"]');
          for (const opt of opts) {
            if (matchesSearchResult(opt, name)) {
              return opt;
            }
          }
        }
        return null;
      },
      { timeout, interval: 300 }
    );
  }

  // The 13 steps total, minus disabled
  function totalSteps() {
    return 13 - DISABLED_STEPS.length;
  }

  function isStepDisabled(stepNum) {
    return DISABLED_STEPS.includes(stepNum);
  }

  function effectiveStepIndex(rawStep) {
    let idx = 0;
    for (let s = 1; s <= 13; s++) {
      if (isStepDisabled(s)) continue;
      idx++;
      if (s === rawStep) return idx;
    }
    return idx;
  }

  function rawStepFromEffective(effIdx) {
    let idx = 0;
    for (let s = 1; s <= 13; s++) {
      if (isStepDisabled(s)) continue;
      idx++;
      if (idx === effIdx) return s;
    }
    return effIdx;
  }

  // ── Slack onboarding detection ─────────────────────────────────
  function isSlackOnboardingActive() {
    if (channelIdFromUrl(location.href)) return false;

    if (
      document.querySelector(
        // Slack onboarding uses disabled tabs (not always aria-disabled)
        '[role="tab"][aria-disabled="true"], ' +
          '[role="tab"].disabled, ' +
          // Slack's onboarding wrapper / setup view
          '.p-workspace__setup_view, ' +
          '[aria-label="Setup"], ' +
          '[data-qa*="onboarding"], ' +
          '[class*="onboarding"]'
      )
    )
      return true;

    const buttons = document.querySelectorAll("button");
    for (const b of buttons) {
      if (
        b.textContent.includes("Let") &&
        b.textContent.includes("Do It")
      )
        return true;
    }

    for (const el of document.querySelectorAll(
      "h1, h2, h3, h4, h5, h6, [role='heading']"
    )) {
      const t = el.textContent;
      if (
        (t.includes("You") && t.includes("Welcome to Slack")) ||
        t.includes("choose a few people") ||
        t.includes("Set up your Slack")
      )
        return true;
    }
    return false;
  }

  async function waitForSlackOnboardingEnd({
    timeout = 300000,
    interval = 1000,
  } = {}) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (!isSlackOnboardingActive()) {
        console.log("[HC] Slack onboarding completed");
        return true;
      }
      await new Promise((r) => setTimeout(r, interval));
    }
    console.warn("[HC] Slack onboarding wait TIMEOUT");
    return false;
  }

  // ── Mascots ────────────────────────────────────────────────────
  const MASCOTS = {
    default: "assets/orpheus-wink.png",
    party: "assets/orpheus-party.png",
  };

  // ── Overlay ─────────────────────────────────────────────────────
  const Overlay = {
    root: null,
    dim: null,
    spotlight: null,
    tooltip: null,
    arrow: null,
    toast: null,
    reopen: null,
    wind: null,
    gustEl: null,
    currentTarget: null,
    cardPlacement: null,

    ensure() {
      if (this.root) return;
      this.root = document.createElement("div");
      this.root.id = "hc-onboarding-root";

      this.dim = document.createElement("div");
      this.dim.id = "hc-dim-layer";
      this.root.appendChild(this.dim);

      this.spotlight = document.createElement("div");
      this.spotlight.id = "hc-spotlight";
      this.spotlight.classList.add("hc-hidden");
      this.root.appendChild(this.spotlight);

      this.arrow = document.createElement("div");
      this.arrow.id = "hc-arrow";
      this.arrow.classList.add("hc-hidden");
      this.arrow.innerHTML =
        '<svg class="hc-chevron" viewBox="0 0 32 24" fill="none"><path d="M2 14l12 8 12-8M2 4l12 8 12-8" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'.repeat(
          3
        );
      this.root.appendChild(this.arrow);

      this.tooltip = document.createElement("div");
      this.tooltip.id = "hc-tooltip";
      this.tooltip.setAttribute("role", "dialog");
      this.tooltip.setAttribute("aria-live", "polite");
      this.tooltip.style.display = "none";
      this.root.appendChild(this.tooltip);

      this.toast = document.createElement("div");
      this.toast.id = "hc-toast";
      this.root.appendChild(this.toast);

      this.reopen = document.createElement("button");
      this.reopen.id = "hc-reopen";
      this.reopen.textContent = "Resume onboarding";
      this.reopen.addEventListener("click", () => Engine.resume());
      this.root.appendChild(this.reopen);

      // Ambient wind (only when motion is allowed)
      if (!reducedMotion()) {
        this.wind = document.createElement("div");
        this.wind.id = "hc-wind";
        for (let i = 0; i < 16; i++) {
          const bit = document.createElement("div");
          bit.className = "hc-wind-bit";
          const top = 6 + Math.random() * 80;
          const scale = 0.4 + Math.random() * 1.2;
          const drift = (Math.random() - 0.5) * 36;
          const dur = 10 + Math.random() * 10;
          const delay = Math.random() * 18;
          bit.style.cssText =
            `top:${top}%;--hc-w-scale:${scale};--hc-w-drift:${drift}px;--hc-w-dur:${dur}s;--hc-w-delay:${delay}s`;
          this.wind.appendChild(bit);
        }
        this.gustEl = document.createElement("div");
        this.gustEl.id = "hc-gust";
        this.wind.appendChild(this.gustEl);
        this.root.appendChild(this.wind);
      }

      document.body.appendChild(this.root);
    },

    setTarget(el) {
      this.currentTarget = el;
      if (!el) {
        this.spotlight.classList.add("hc-hidden");
        this.arrow.classList.add("hc-hidden");
        this.dim.style.background = "";
        this.position();
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 8;
      this.spotlight.style.left = r.left - pad + "px";
      this.spotlight.style.top = r.top - pad + "px";
      this.spotlight.style.width = r.width + pad * 2 + "px";
      this.spotlight.style.height = r.height + pad * 2 + "px";
      this.spotlight.classList.remove("hc-hidden");

      // Arrow above the target
      const ax = r.left + r.width / 2 - 18;
      const ay = r.top - 78;
      if (ay > 20) {
        this.arrow.style.left = ax + "px";
        this.arrow.style.top = ay + "px";
        this.arrow.classList.remove("hc-hidden");
      } else {
        this.arrow.classList.add("hc-hidden");
      }
      this.position();
    },

    renderStep(opts) {
      this.ensure();

      const raw = opts.stepIndex;
      const total = totalSteps();
      const eff = effectiveStepIndex(raw);
      this.cardPlacement = opts.placement || null;

      // Card variant classes
      this.tooltip.classList.remove("hc-wide", "hc-tall", "hc-full");
      if (opts.wide) {
        this.tooltip.classList.add(opts.wide === true ? "hc-wide" : "hc-" + opts.wide);
      }
      if (opts.tall) {
        this.tooltip.classList.add(opts.tall === true ? "hc-tall" : "hc-" + opts.tall);
      }

      // Header
      const header =
        '<div class="hc-header">' +
        '<span class="hc-brand"><img class="hc-flag" src="' +
        assetUrl("assets/flag-orpheus.svg") +
        '" alt="">Hack Club</span>' +
        '<span class="hc-step-counter">Step ' +
        eff +
        " of " +
        total +
        "</span>" +
        "</div>";

      // Progress bar
      const pct = Math.round((eff / total) * 100);
      const dots =
        '<div class="hc-progress" id="hc-progress">' +
        '<div class="hc-bar" style="width:' +
        pct +
        '%"></div></div>';

      // Title
      const title =
        '<div class="hc-title">' +
        '<span class="hc-title-emoji">' +
        (opts.emoji || "💬") +
        "</span>" +
        opts.title +
        "</div>";

      // Body
      const body = '<div class="hc-body">' + (opts.body || "") + "</div>";

      // Actions
      let actionsLeft = "";
      let actionsRight = "";

      if (opts.showSkip !== false) {
        actionsLeft +=
          '<button class="hc-ghost" id="hc-skip">Skip tutorial</button>';
      }
      if (opts.showBack) {
        actionsLeft +=
          '<button class="hc-ghost" id="hc-back">← Back</button>';
      }

      if (opts.onPrimary) {
        actionsRight +=
          '<button class="hc-primary" id="hc-primary">' +
          (opts.primaryLabel || "Next →") +
          "</button>";
      }
      if (opts.onSecondary) {
        actionsRight =
          '<button class="hc-secondary" id="hc-secondary">' +
          (opts.secondaryLabel || "Learn more") +
          "</button>" +
          actionsRight;
      }

      const actions =
        '<div class="hc-actions">' +
        '<div class="hc-actions-left">' +
        actionsLeft +
        "</div>" +
        '<div class="hc-actions-right">' +
        actionsRight +
        "</div>" +
        "</div>";

      // Mascot image
      const mascotKey = opts.mascot || "default";
      const mascotImg = MASCOTS[mascotKey] || MASCOTS.default;
      const mascotCls =
        mascotKey === "party" ? "hc-mascot hc-mascot-party" : "hc-mascot";
      const mascot =
        '<div class="' +
        mascotCls +
        '"><img src="' +
        assetUrl(mascotImg) +
        '" alt="" draggable="false"></div>';

      this.tooltip.innerHTML =
        header + dots + '<div class="hc-content">' + title + body + actions + mascot + '</div>';
      this.tooltip.style.display = "";
      this.tooltip.classList.add("hc-pop");

      // Position the card
      this.position();

      // Wire buttons
      const prim = this.tooltip.querySelector("#hc-primary");
      if (prim && opts.onPrimary) {
        prim.addEventListener("click", opts.onPrimary);
        if (opts.primaryDisabled) prim.disabled = true;
      }

      const secondary = this.tooltip.querySelector("#hc-secondary");
      if (secondary && opts.onSecondary) {
        secondary.addEventListener("click", opts.onSecondary);
      }

      const skip = this.tooltip.querySelector("#hc-skip");
      if (skip) {
        skip.addEventListener("click", opts.onSkip || (() => Engine.stop()));
      }

      const back = this.tooltip.querySelector("#hc-back");
      if (back && opts.onBack) {
        back.addEventListener("click", opts.onBack);
      }

      // Gust sweep
      if (typeof this.gust === "function") this.gust();

      console.log(
        "[HC] rendered step " + eff + " (raw " + raw + "): " + opts.title
      );
    },

    position() {
      if (!this.tooltip || this.tooltip.style.display === "none") return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tw = this.tooltip.offsetWidth;
      const th = this.tooltip.offsetHeight;

      // Thread controls live over the message list. Keep that instruction
      // card over the sidebar so it cannot intercept the hover gesture.
      if (this.cardPlacement === "top-left") {
        this.tooltip.style.left = "20px";
        this.tooltip.style.top = Math.min(120, Math.max(12, vh - th - 12)) + "px";
        return;
      }

      // Try to place the card near the target, or center if no target
      if (this.currentTarget) {
        const tr = this.currentTarget.getBoundingClientRect();
        // Prefer right side of target, or left if not enough room
        let left = tr.right + 24;
        if (left + tw + 20 > vw) {
          left = tr.left - tw - 24;
        }
        // Vertical: center relative to target, but keep on screen
        let top = tr.top + tr.height / 2 - th / 2;
        if (top < 12) top = 12;
        if (top + th + 12 > vh) top = vh - th - 12;
        // Fallback to center if off screen
        if (left < 12) {
          left = Math.max(12, vw / 2 - tw / 2);
          top = Math.max(12, vh / 2 - th / 2);
        }
        this.tooltip.style.left = left + "px";
        this.tooltip.style.top = top + "px";
      } else {
        this.tooltip.style.left = vw / 2 - tw / 2 + "px";
        this.tooltip.style.top = vh / 2 - th / 2 + "px";
      }
    },

    gust() {
      if (!this.gustEl || reducedMotion()) return;
      this.gustEl.classList.remove("hc-gust-run");
      // Force reflow so the animation re-triggers
      void this.gustEl.offsetWidth;
      this.gustEl.classList.add("hc-gust-run");
    },

    celebrate() {
      if (reducedMotion()) return;
      const layer = document.createElement("div");
      layer.className = "hc-confetti-layer";
      const colors = [
        "#ec3750",
        "#ff8c37",
        "#ffd23f",
        "#33d6a6",
        "#338eda",
        "#7c5cbf",
      ];
      for (let i = 0; i < 80; i++) {
        const piece = document.createElement("div");
        piece.className = "hc-confetti";
        const color = colors[Math.floor(Math.random() * colors.length)];
        const left = Math.random() * 100;
        const dur = 1.8 + Math.random() * 1.5;
        const delay = Math.random() * 0.8;
        const sizeW = 5 + Math.random() * 8;
        const sizeH = 6 + Math.random() * 10;
        const spin = 360 + Math.random() * 720;
        piece.style.cssText =
          `left:${left}%;width:${sizeW}px;height:${sizeH}px;background:${color};` +
          `animation-duration:${dur}s;animation-delay:${delay}s;` +
          `--hc-spin:${spin}deg;border-radius:${Math.random() > 0.5 ? "50%" : "2px"}`;
        layer.appendChild(piece);
      }
      document.body.appendChild(layer);
      setTimeout(() => layer.remove(), 5000);
    },

    showToast(msg, duration) {
      if (!this.toast) return;
      this.toast.textContent = msg;
      this.toast.classList.add("hc-visible");
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.toast.classList.remove("hc-visible");
      }, duration || 2000);
    },

    hide() {
      if (this.tooltip) this.tooltip.style.display = "none";
      this.setTarget(null);
    },

    destroy() {
      if (this.root) {
        this.root.remove();
        this.root = null;
        this.dim = null;
        this.spotlight = null;
        this.tooltip = null;
        this.arrow = null;
        this.toast = null;
        this.reopen = null;
        this.wind = null;
        this.gustEl = null;
      }
    },
  };

  // ── Engine ──────────────────────────────────────────────────────
  const Engine = {
    stepIndex: 0,
    substep: 0,
    active: false,

    getSubstep() {
      return this.substep;
    },

    setSubstep(val) {
      this.substep = val;
      try {
        localStorage.setItem(HC_GUIDE_SUBSTEP, String(val));
      } catch (e) {}
    },

    save() {
      try {
        localStorage.setItem(HC_GUIDE_STEP, String(this.stepIndex));
        localStorage.setItem(HC_GUIDE_SUBSTEP, String(this.substep));
      } catch (e) {}
    },

    load() {
      try {
        const s = parseInt(localStorage.getItem(HC_GUIDE_STEP));
        const ss = parseInt(localStorage.getItem(HC_GUIDE_SUBSTEP));
        if (!isNaN(s) && s >= 1 && s <= 13) {
          this.stepIndex = s;
          this.substep = isNaN(ss) ? 0 : ss;
          return true;
        }
      } catch (e) {}
      return false;
    },

    start(step) {
      if (this.active) return;
      this.active = true;
      Overlay.ensure();
      this.stepIndex = step || 1;
      this.substep = 0;
      this.save();
      this.render();
    },

    stop() {
      try {
        localStorage.setItem(HC_GUIDE_SEEN, "1");
        localStorage.setItem(HC_GUIDE_COMPLETED, "1");
      } catch (e) {}
      this.active = false;
      Overlay.hide();
      Overlay.destroy();
    },

    resume() {
      try {
        localStorage.removeItem(HC_GUIDE_COMPLETED);
      } catch (e) {}
      this.active = true;
      Overlay.ensure();
      if (this.load()) {
        this.render();
      } else {
        this.start(1);
      }
    },

    next() {
      let n = this.stepIndex + 1;
      while (n <= 13 && isStepDisabled(n)) n++;
      if (n > 13) {
        this.stepIndex = 13;
        this.save();
        this.render();
        return;
      }
      this.stepIndex = n;
      this.substep = 0;
      this.save();
      this.render();
    },

    prev() {
      let prev = this.stepIndex - 1;
      while (prev >= 1 && isStepDisabled(prev)) prev--;
      if (prev < 1) return;
      this.stepIndex = prev;
      this.substep = 0;
      this.save();
      this.render();
    },

    goto(raw) {
      this.stepIndex = raw;
      this.substep = 0;
      this.active = true;
      Overlay.ensure();
      this.save();
      this.render();
    },

    render() {
      if (!this.active) return;
      const step = this.stepIndex;
      // Check if disabled
      if (isStepDisabled(step)) {
        this.next();
        return;
      }
      const fn = this.steps[step];
      if (fn) {
        fn.call(this);
      } else {
        console.error("[HC] No handler for step " + step);
        this.next();
      }
    },

    // ── Steps ────────────────────────────────────────────────────
    steps: {
      // STEP 1 — WELCOME + INTRODUCE YOURSELF (2-phase action step)
      async 1() {
        let phase = Engine.getSubstep();

        if (phase === 0 || phase === 1) {
          Engine.setSubstep(1);
          Overlay.setTarget(null);
          Overlay.renderStep({
            stepIndex: 1,
            emoji: "👋",
            title: "Welcome to Hack Club!",
            body:
              "You're in <b>#welcome</b> — this channel is for new " +
              "members to get oriented, ask questions, and meet " +
              "people who can help.<br><br>" +
              "Let's start now! Say hi to the community.",
            primaryLabel: "Introduce myself →",
            onPrimary: () => {
              Engine.setSubstep(2);
              Engine.render();
            },
            showSkip: true,
            mascot: "default",
          });
        } else if (phase === 2) {
          Overlay.setTarget(null);
          Overlay.renderStep({
            stepIndex: 1,
            emoji: "✍️",
            title: "Say hello!",
            body:
              "Type a message introducing yourself — your name, " +
              "where you're from, what you're into — " +
              "and press <b>Enter</b> to send it.",
            showSkip: true,
            showBack: true,
            onBack: () => {
              Engine.setSubstep(1);
              Engine.render();
            },
          });

          // Highlight the composer
          const msgBox = await waitForElement(
            '[data-qa="message_input"], ' +
              '[role="textbox"][aria-label*="Message"], ' +
              '.p-message_input_container [role="textbox"]',
            { timeout: 30000 }
          );
          if (msgBox && Engine.stepIndex === 1 && Engine.getSubstep() === 2) {
            Overlay.setTarget(msgBox);
          }

          // Auto-advance when the user sends a message. Detect via the
          // composer clearing after typing (reliable in Slack's virtualized
          // #welcome list, unlike global message counts).
          const sent = await waitForComposerSend(180000);
          if (sent && Engine.stepIndex === 1 && Engine.getSubstep() === 2) {
            Engine.next();
          }
        }
      },

      // STEP 2 — SIDEBAR + CHANNELS
      async 2() {
        Overlay.setTarget(null);
        const sidebar = document.querySelector(
          '[role="tree"][aria-label*="Channels"], ' +
            '.p-channel_sidebar [role="tree"], ' +
            '[role="tree"]'
        );
        if (sidebar && sidebar.getBoundingClientRect().width > 100) {
          Overlay.setTarget(sidebar);
        }
        Overlay.renderStep({
          stepIndex: 2,
          emoji: "📂",
          title: "Sidebar & Channels",
          body:
            "The left panel is the <b>sidebar</b>. Every channel with a " +
            "<b>#</b> is a conversation you can jump into.<br><br>" +
            "Click any channel name to switch — it's like changing rooms " +
            "in a giant house.",
          primaryLabel: "Next →",
          onPrimary: () => Engine.next(),
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
        });
      },

      // STEP 3 — SEARCH
      async 3() {
        Overlay.setTarget(null);
        const searchBtn =
          document.querySelector(
            '[data-qa="top_nav_search"], ' +
              '[aria-label="Search"], ' +
              'button[aria-label*="Search"]'
          );
        if (searchBtn) Overlay.setTarget(searchBtn);
        Overlay.renderStep({
          stepIndex: 3,
          emoji: "🔍",
          title: "Search",
          body:
            "The search bar at the top is your superpower. " +
            "You can find <b>channels</b>, <b>people</b>, " +
            "and <b>messages</b> instantly.<br><br>" +
            "Try searching for \"#code\" or \"@msw\" — it's fast.",
          primaryLabel: "Next →",
          onPrimary: () => Engine.next(),
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
        });
      },

      // STEP 4 — JOIN CHANNELS
      async 4() {
        Overlay.setTarget(null);
        Overlay.renderStep({
          stepIndex: 4,
          emoji: "➕",
          title: "Join More Channels",
          body:
            "Click the channel name at the top of a channel, then pick " +
            '"Join" to add yourself.<br><br>' +
            "Or from the sidebar, click <b>Add channels</b> to browse " +
            "everything Hack Club has to offer.",
          primaryLabel: "Next →",
          onPrimary: () => Engine.next(),
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
        });
      },

      // STEP 5 — #HELP (ACTION STEP — no Next button)
      async 5() {
        Overlay.setTarget(null);
        const helpChannel = await findSidebarChannel(HELP_CHANNEL);
        if (helpChannel) {
          helpChannel.classList.add("hc-channel-glow");
          Overlay.setTarget(helpChannel);
        }
        Overlay.renderStep({
          stepIndex: 5,
          emoji: "🆘",
          title: "Need help? Check #help",
          body:
            "If you're ever stuck, <b>#help</b> is the place to go. " +
            "Our Gardeners (friendly helpers) hang out there.<br><br>" +
            "Click <b>#help</b> in the sidebar to open it.",
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
          // No onPrimary / primaryLabel — user must click the channel
        });

        // Wait for user to navigate to the help channel
        const arrived = await waitForChannelNav(HELP_CHANNEL);
        if (arrived && Engine.stepIndex === 5) {
          Engine.next();
        }
      },

      // STEP 6 — DM CHRISTIAN (4-PHASE ACTION STEP)
      async 6() {
        Overlay.setTarget(null);
        let phase = Engine.getSubstep();

        // If already in Christian DM, skip straight to message phase
        if (phase === 0 && isInChristianDM()) {
          Engine.setSubstep(2);
          phase = 2;
        }

        if (phase === 0 || phase === 1) {
          // Render the card immediately so the user sees it
          Engine.setSubstep(1);
          Overlay.renderStep({
            stepIndex: 6,
            emoji: "💬",
            title: "DM Christian",
            body:
              "Let's say hi to <b>Christian</b>, our community lead.<br><br>" +
              'Click the <b>search bar</b> at the top, type <b>"Christian"</b>, ' +
              "then click their name in the results to open a DM.",
            showSkip: true,
            showBack: true,
            onBack: () => Engine.prev(),
          });

          // Highlight the search bar
          const searchBtn = await waitForElement(
            '[data-qa="top_nav_search"], ' +
              '[aria-label="Search"], ' +
              '[data-qa="search_input"], ' +
              '[placeholder*="Search"], ' +
              '.p-top_nav__search, ' +
              'button[aria-label*="Search"]'
          );
          if (searchBtn) Overlay.setTarget(searchBtn);

          // When the search dialog opens, highlight the query input
          (async () => {
            const queryInput = await waitForElement(
              '[role="combobox"][aria-label="Query"], ' +
                '.c-search__input, ' +
                '[data-qa="search_input"], ' +
                '#search-dialog input',
              { timeout: 60000 }
            );
            if (queryInput && Engine.stepIndex === 6 && Engine.getSubstep() === 1) {
              console.log("[HC] step6: highlighting query input");
              Overlay.setTarget(queryInput);
            }
          })();

          // Also watch for Christian's name in search results and highlight it
          (async () => {
            const result = await findSearchResultUser("christian", { timeout: 30000 });
            if (result && Engine.stepIndex === 6 && Engine.getSubstep() === 1) {
              result.classList.add("hc-channel-glow");
              Overlay.setTarget(result);
            }
          })();

          // Wait for the user to navigate to Christian's DM
          const dm = await waitForUserDM(60000);
          if (dm && Engine.stepIndex === 6) {
            Engine.setSubstep(2);
            Engine.render();
          }
        } else if (phase === 2) {
          // Phase 2: Show the composer, tell user to send a message
          Overlay.setTarget(null);
          Overlay.renderStep({
            stepIndex: 6,
            emoji: "✍️",
            title: "Send a message",
            body:
              "You're in Christian's DMs! Let's say hi.<br><br>" +
              'Type <b>"SAy hi!!"</b> in the message box and press Enter.',
            showSkip: true,
            showBack: true,
            onBack: () => {
              Engine.prev();
            },
            onPrimary: () => {
              Engine.setSubstep(3);
              Engine.render();
            },
            primaryLabel: "Next →",
          });

          // Highlight the message textbox
          const msgBox = await waitForElement(
            '[data-qa="message_input"], ' +
              '[role="textbox"][aria-label*="Message"], ' +
              '[role="textbox"][aria-label*="christian"], ' +
              '.p-message_input_container [role="textbox"]',
            { timeout: 30000 }
          );
          if (msgBox && Engine.stepIndex === 6 && Engine.getSubstep() === 2) {
            console.log("[HC] step6 phase2: highlighting message textbox");
            Overlay.setTarget(msgBox);
          }

          // Auto-advance when the user sends a message. Detect via the
          // composer clearing after typing rather than message counts —
          // opening the DM lazily renders existing history, which would
          // otherwise inflate the count and falsely auto-advance.
          const sent = await waitForComposerSend(180000);
          if (sent && Engine.stepIndex === 6 && Engine.getSubstep() === 2) {
            Engine.setSubstep(3);
            Engine.render();
          }
        } else if (phase === 3) {
          // Phase 3: Reply in a thread
          Overlay.setTarget(null);
          Overlay.renderStep({
            stepIndex: 6,
            emoji: "🧵",
            title: "Reply in a thread",
            placement: "top-left",
            body:
              "Now try <b>replying in a thread</b>!<br><br>" +
              "Hover over your message (or Christian's) and click the <b>💬</b> icon " +
              "to open a thread. Then type a reply and press <b>Enter</b>.",
            showSkip: true,
            showBack: true,
            onBack: () => {
              Engine.setSubstep(2);
              Engine.render();
            },
            onPrimary: () => {
              Engine.setSubstep(4);
              Engine.render();
            },
            primaryLabel: "Next →",
          });

          // Highlight the most recent message
          (async () => {
            const threadButton = await waitForElement(
              () => {
                const msg = getLatestMessageEl();
                if (!msg) return null;
                revealMessageActions(msg);
                return findThreadButton(msg);
              },
              { timeout: 15000, interval: 250 }
            );
            if (
              threadButton &&
              Engine.stepIndex === 6 &&
              Engine.getSubstep() === 3
            ) {
              Overlay.setTarget(threadButton);
            }
          })();

          const threadTimeout = window.__hcTestMode ? 2000 : 120000;
          const threadOpened = await waitForThreadPanel(threadTimeout);
          if (threadOpened && Engine.stepIndex === 6 && Engine.getSubstep() === 3) {
            Overlay.setTarget(null);
            Overlay.renderStep({
              stepIndex: 6,
              emoji: "🧵",
              title: "Type in the thread",
              placement: "top-left",
              body:
                "Great, the thread is open!<br><br>" +
                "Type a reply in the thread composer and press <b>Enter</b>.",
              showSkip: true,
              showBack: true,
              onBack: () => {
                Engine.setSubstep(2);
                Engine.render();
              },
              onPrimary: () => {
                Engine.setSubstep(4);
                Engine.render();
              },
              primaryLabel: "Next →",
            });

            const sendTimeout = window.__hcTestMode ? 1000 : 180000;
            // Scope to the thread pane so we detect the reply typed in the
            // thread composer, not the main channel/DM composer.
            const sent = await waitForComposerSend(sendTimeout, findThreadPane);
            if (sent && Engine.stepIndex === 6 && Engine.getSubstep() === 3) {
              Engine.setSubstep(4);
              Engine.render();
            }
          }
        } else if (phase === 4) {
          // Phase 4: Add a reaction
          Overlay.setTarget(null);
          Overlay.renderStep({
            stepIndex: 6,
            emoji: "😊",
            title: "Add a reaction",
            body:
              "One more thing — <b>reactions</b>!<br><br>" +
              "Hover over a message and click the <b>😊</b> icon, " +
              "then pick an emoji. It's the fastest way to say 'same' or 'lol'.",
            showSkip: true,
            showBack: true,
            onBack: () => {
              Engine.setSubstep(3);
              Engine.render();
            },
            onPrimary: () => Engine.next(),
            primaryLabel: "Next →",
          });

          // Highlight the most recent message
          (async () => {
            const msg = await waitForElement(() => getLatestMessageEl(), {
              timeout: 15000,
            });
            if (msg && Engine.stepIndex === 6 && Engine.getSubstep() === 4) {
              Overlay.setTarget(msg);
            }
          })();

          const reactTimeout = window.__hcTestMode ? 2000 : 120000;
          const reacted = await waitForReaction(reactTimeout);
          if (reacted && Engine.stepIndex === 6 && Engine.getSubstep() === 4) {
            Overlay.showToast("Nice! 🎉", 1500);
            setTimeout(() => {
              if (Engine.stepIndex === 6) Engine.next();
            }, 1800);
          }
        }
      },

      // STEP 7 — NICE WORK
      async 7() {
        Overlay.setTarget(null);
        Overlay.renderStep({
          stepIndex: 7,
          emoji: "🧵",
          title: "You just used threads & reactions!",
          body:
            "You <b>replied in a thread</b> and added a <b>reaction</b> " +
            "— two skills that'll make Slack so much better.<br><br>" +
            "Threads keep conversations organized. " +
            "Reactions let you respond without typing a word.",
          primaryLabel: "Next →",
          onPrimary: () => Engine.next(),
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
        });
      },

      // STEP 8 — FORMATTING
      async 8() {
        Overlay.setTarget(null);
        Overlay.renderStep({
          stepIndex: 8,
          emoji: "🎨",
          title: "Make It Fancy",
          body:
            "Slack messages support formatting:<br><br>" +
            '<ul class="hc-list">' +
            "<li><b>*bold*</b> for <b>bold</b></li>" +
            "<li><i>_italic_</i> for <i>italic</i></li>" +
            "<li>`code` for <code>code</code></li>" +
            "<li>&gt; for blockquotes</li>" +
            "</ul>",
          primaryLabel: "Next →",
          onPrimary: () => Engine.next(),
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
        });
      },

      // STEP 9 — #LOUNGE (ACTION STEP)
      async 9() {
        Overlay.setTarget(null);
        const loungeChannel = await findSidebarChannel(LOUNGE_CHANNEL);
        if (loungeChannel) {
          loungeChannel.classList.add("hc-channel-glow");
          Overlay.setTarget(loungeChannel);
        }
        Overlay.renderStep({
          stepIndex: 9,
          emoji: "🛋️",
          title: "Say hi in #lounge",
          body:
            "Time to say hello! <b>#lounge</b> is our hangout spot — " +
            "casual chat, random stuff, and meeting other members.<br><br>" +
            "Click <b>#lounge</b> in the sidebar.",
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
        });

        const arrived = await waitForChannelNav(LOUNGE_CHANNEL);
        if (arrived && Engine.stepIndex === 9) {
          Engine.next();
        }
      },

      // STEP 10 — NOTIFICATIONS (shows how to mute)
      async 10() {
        Overlay.setTarget(null);
        const notifyBtn = document.querySelector(
          'button[aria-label="Edit notifications"], ' +
            'button[aria-label="Mute conversation"], ' +
            'button[aria-label*="notification" i], ' +
            'button[aria-label*="Notification"]'
        );
        if (notifyBtn) {
          notifyBtn.classList.add("hc-channel-glow");
          Overlay.setTarget(notifyBtn);
        }
        Overlay.renderStep({
          stepIndex: 10,
          emoji: "🔔",
          title: "Don't let Slack own you",
          body:
            "Channels can get noisy — but you're in control.<br><br>" +
            "The <b>Edit notifications</b> button highlighted above " +
            "lets you <b>mute</b> a channel or tune how it alerts you.<br><br>" +
            "You can also set <b>Do Not Disturb</b> hours in your profile.",
          primaryLabel: "Next →",
          onPrimary: () => Engine.next(),
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
        });
      },

      // STEP 11 — CODE OF CONDUCT & SAFETY
      async 11() {
        Overlay.setTarget(null);

        Overlay.renderStep({
          stepIndex: 11,
          emoji: "🤝",
          title: "Be excellent & stay safe",
          body:
            '<div class="hc-coc-container" style="width:100%;height:100%;"></div>',
          wide: "full",
          showSkip: true,
          showBack: true,
          onBack: () => Engine.prev(),
          onPrimary: () => Engine.next(),
          primaryLabel: "I've read it →",
        });

        const container = document.querySelector(".hc-coc-container");
        if (container) {
          const iframe = document.createElement("iframe");
          iframe.style.cssText =
            "width:100%;height:100%;border:none;display:block;background:#fff;";
          iframe.setAttribute("title", "Hack Club Code of Conduct");
          iframe.setAttribute("loading", "lazy");
          iframe.src = URLS.conduct;
          container.appendChild(iframe);
        }
      },

      // STEP 12 — MEET EVAN + OPTIONAL #EPS-CONDUIT WALKTHROUGH
      async 12() {
        Overlay.setTarget(null);
        const phase = Engine.getSubstep();

        if (phase === 0) {
          Overlay.renderStep({
            stepIndex: 12,
            emoji: "👋",
            title: "Meet Evan, our Community Manager",
            body:
              '<div style="display:flex;gap:16px;align-items:start;">' +
              '<img src="https://avatars.slack-edge.com/2025-12-02/10050157116913_03dc5008888e0da65b5a_512.jpg" ' +
              'style="width:96px;height:96px;border-radius:50%;flex-shrink:0;" ' +
              'alt="Evan Streams"/>' +
              '<div><b>Evan Streams</b><br><span style="color:#9aa0b4;">Community Manager</span><br><br>' +
              "Evan manages the Hack Club Online Community. Before Hack Club, " +
              "he taught debate in the US and China. He loves hiking, reading, " +
              "and thinking about the future of technology.</div>" +
              "</div>",
            secondaryLabel: "Join Evan's channel",
            onSecondary: () => {
              Engine.setSubstep(1);
              Engine.render();
            },
            primaryLabel: "Next →",
            onPrimary: () => Engine.next(),
            showSkip: true,
            showBack: true,
            onBack: () => Engine.prev(),
          });
        } else if (phase === 1) {
          Overlay.renderStep({
            stepIndex: 12,
            emoji: "🔍",
            title: "Find #eps-conduit",
            body:
              "Click the <b>search bar</b> at the top, type " +
              '<b>eps-conduit</b>, then choose the channel from the results.',
            primaryLabel: "Not now →",
            onPrimary: () => Engine.next(),
            showSkip: true,
            showBack: true,
            onBack: () => {
              Engine.setSubstep(0);
              Engine.render();
            },
          });

          const searchBtn = await waitForElement(
            '[data-qa="top_nav_search"], [aria-label="Search"], ' +
              '[data-qa="search_input"], .p-top_nav__search, ' +
              'button[aria-label*="Search"]'
          );
          if (searchBtn && Engine.stepIndex === 12 && Engine.getSubstep() === 1) {
            Overlay.setTarget(searchBtn);
          }

          (async () => {
            const queryInput = await waitForElement(
              '[role="combobox"][aria-label="Query"], .c-search__input, ' +
                '[data-qa="search_input"], #search-dialog input',
              { timeout: 60000 }
            );
            if (
              queryInput &&
              Engine.stepIndex === 12 &&
              Engine.getSubstep() === 1
            ) {
              Overlay.setTarget(queryInput);
            }
          })();

          (async () => {
            const result = await findSearchResultUser("eps-conduit", {
              timeout: 60000,
            });
            if (result && Engine.stepIndex === 12 && Engine.getSubstep() === 1) {
              result.classList.add("hc-channel-glow");
              Overlay.setTarget(result);
            }
          })();

          const arrived = await waitForChannelNav(EPS_CONDUIT_CHANNEL, {
            timeout: 120000,
          });
          if (arrived && Engine.stepIndex === 12 && Engine.getSubstep() === 1) {
            Engine.setSubstep(2);
            Engine.render();
          }
        } else if (phase === 2) {
          Overlay.renderStep({
            stepIndex: 12,
            emoji: "➕",
            title: "Join #eps-conduit",
            body:
              "You're here! Click <b>Join Channel</b> at the bottom to join " +
              "Evan's debate and discussion channel.",
            primaryLabel: "Not now →",
            onPrimary: () => Engine.next(),
            showSkip: true,
            showBack: true,
            onBack: () => {
              Engine.setSubstep(0);
              Engine.render();
            },
          });

          const joinButton = await waitForElement(
            () => {
              for (const button of document.querySelectorAll("button")) {
                if (button.textContent.trim() === "Join Channel") return button;
              }
              return null;
            },
            { timeout: 30000 }
          );
          if (joinButton && Engine.stepIndex === 12 && Engine.getSubstep() === 2) {
            Overlay.setTarget(joinButton);
            joinButton.addEventListener(
              "click",
              () => {
                setTimeout(() => {
                  if (Engine.stepIndex === 12 && Engine.getSubstep() === 2) {
                    Overlay.showToast("Joined #eps-conduit! 🎉", 1500);
                    Engine.next();
                  }
                }, 800);
              },
              { once: true }
            );
          }
        }
      },

      // STEP 13 — YOU'RE ALL SET
      async 13() {
        Overlay.setTarget(null);
        Overlay.renderStep({
          stepIndex: 13,
          emoji: "🎉",
          title: "You're all set!",
          body:
            "You know the basics. The rest you'll pick up as you go — " +
            "Hack Club is what you make of it.<br><br>" +
            "Be kind, have fun, and build cool stuff. 💚",
          primaryLabel: "Finish 🎉",
          onPrimary: () => Engine.stop(),
          showSkip: false,
          showBack: false,
          mascot: "party",
        });
        Overlay.celebrate();
      },
    },

    scheduleAutoAdvance() {},
  };

  // ── Expose for test harness & debug ─────────────────────────────
  window.__hcEngine = Engine;
  window.__hcOverlay = Overlay;

  // ── Keyboard navigation ────────────────────────────────────────
  document.addEventListener("keydown", (e) => {
    if (!Engine.active) return;
    // Don't hijack typing in editable fields
    const tag = e.target?.tagName || "";
    const isEditable =
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      e.target?.isContentEditable ||
      e.target?.closest?.(".ql-editor") ||
      e.target?.closest?.('[contenteditable="true"]');
    if (isEditable) return;

    if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      Engine.next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      Engine.prev();
    }
  });

  // ── URL change observer (reposition after SPA nav) ──────────────
  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      Overlay.position();
    }
  }, 600);

  // ── Debug panel ────────────────────────────────────────────────
  function createDebugPanel() {
    const panel = document.createElement("div");
    panel.id = "hc-debug-panel";
    panel.style.cssText =
      "position:fixed;bottom:70px;right:20px;z-index:2147483647;" +
      "background:#0c0e17;color:#d8dbe8;padding:12px 14px;" +
      "border-radius:10px;font:12px/1.4 ui-monospace,Menlo,monospace;" +
      "box-shadow:0 8px 28px rgba(0,0,0,.6);display:none;" +
      "max-width:340px;border:1px solid rgba(255,255,255,0.08)";

    panel.innerHTML =
      '<div style="font-weight:800;margin-bottom:6px;color:#ec3750;">' +
      "🐛 Debug Panel</div>" +
      '<div id="hc-debug-info" style="margin-bottom:8px;color:#9aa0b4;font-size:11px;">' +
      "Step: —</div>" +
      '<div style="display:flex;flex-wrap:wrap;gap:4px;">' +
      '<button id="hc-dbg-prev" style="background:#2a2e3d;color:#fff;border:none;padding:4px 8px;border-radius:6px;cursor:pointer;font-size:11px;">◀ Prev</button>' +
      '<button id="hc-dbg-next" style="background:#2a2e3d;color:#fff;border:none;padding:4px 8px;border-radius:6px;cursor:pointer;font-size:11px;">▶ Next</button>' +
      '<button id="hc-dbg-restart" style="background:#2a2e3d;color:#fff;border:none;padding:4px 8px;border-radius:6px;cursor:pointer;font-size:11px;">Restart</button>' +
      '<button id="hc-dbg-skip" style="background:#2a2e3d;color:#fff;border:none;padding:4px 8px;border-radius:6px;cursor:pointer;font-size:11px;">Skip</button>' +
      "</div>" +
      '<div style="margin-top:6px;display:flex;align-items:center;gap:4px;">' +
      '<label style="font-size:11px;color:#9aa0b4;">Step:</label>' +
      '<select id="hc-dbg-step-select" style="flex:1;background:#2a2e3d;color:#fff;border:none;border-radius:4px;padding:2px 4px;font-size:11px;"></select>' +
      "</div>";

    document.body.appendChild(panel);

    // Populate step dropdown
    const sel = document.getElementById("hc-dbg-step-select");
    for (let i = 1; i <= 13; i++) {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = "Step " + i + (isStepDisabled(i) ? " (disabled)" : "");
      sel.appendChild(opt);
    }

    document.getElementById("hc-dbg-prev").addEventListener("click", () => {
      Engine.prev();
      updateDebugInfo();
    });
    document.getElementById("hc-dbg-next").addEventListener("click", () => {
      Engine.next();
      updateDebugInfo();
    });
    document.getElementById("hc-dbg-restart").addEventListener("click", () => {
      try {
        localStorage.removeItem(HC_GUIDE_SEEN);
        localStorage.removeItem(HC_GUIDE_COMPLETED);
        localStorage.removeItem(HC_GUIDE_STEP);
        localStorage.removeItem(HC_GUIDE_SUBSTEP);
      } catch (e) {}
      Engine.start(1);
      updateDebugInfo();
    });
    document.getElementById("hc-dbg-skip").addEventListener("click", () => {
      Engine.stop();
      updateDebugInfo();
    });
    sel.addEventListener("change", () => {
      Engine.goto(parseInt(sel.value));
      updateDebugInfo();
    });

    function updateDebugInfo() {
      const info = document.getElementById("hc-debug-info");
      if (info) {
        info.textContent =
          "Step: " +
          Engine.stepIndex +
          " (substep: " +
          Engine.getSubstep() +
          ") | active: " +
          Engine.active;
      }
      const sel2 = document.getElementById("hc-dbg-step-select");
      if (sel2) sel2.value = String(Engine.stepIndex);
    }

    // Update periodically
    setInterval(updateDebugInfo, 1000);
    updateDebugInfo();

    return panel;
  }

  let debugVisible = false;

  function setDebugVisible(show) {
    debugVisible = !!show;
    try {
      if (debugVisible) localStorage.setItem(HC_DEBUG, "1");
      else localStorage.removeItem(HC_DEBUG);
    } catch (e) {}
    const panel =
      document.getElementById("hc-debug-panel") || createDebugPanel();
    panel.style.display = debugVisible ? "block" : "none";
    return debugVisible;
  }

  // Use capture phase so Slack's own keyboard handlers can't swallow the
  // shortcut before it reaches us.
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d")) {
        e.preventDefault();
        e.stopPropagation();
        setDebugVisible(!debugVisible);
      }
    },
    true
  );

  // ── Boot ────────────────────────────────────────────────────────
  async function boot() {
    // Restore the debug panel if it was left enabled last session.
    try {
      if (localStorage.getItem(HC_DEBUG)) setDebugVisible(true);
    } catch (e) {}

    const seen = localStorage.getItem(HC_GUIDE_SEEN);
    const completed = localStorage.getItem(HC_GUIDE_COMPLETED);
    const savedStep = localStorage.getItem(HC_GUIDE_STEP);
    console.log("[HC] boot — seen:", seen, "completed:", completed, "savedStep:", savedStep);

    // Clear any stale state so re-testing works:
    // If completed flag is set, wipe everything so next page load starts fresh.
    if (completed) {
      console.log("[HC] clearing stale tour state");
      localStorage.removeItem(HC_GUIDE_SEEN);
      localStorage.removeItem(HC_GUIDE_COMPLETED);
      localStorage.removeItem(HC_GUIDE_STEP);
      localStorage.removeItem(HC_GUIDE_SUBSTEP);
    }

    const c2 = localStorage.getItem(HC_GUIDE_COMPLETED);
    const s2 = localStorage.getItem(HC_GUIDE_SEEN);
    const st2 = localStorage.getItem(HC_GUIDE_STEP);
    console.log("[HC] boot — seen:", s2, "completed:", c2, "savedStep:", st2);

    if (c2) {
      console.log("[HC] tour already completed, skipping");
      return;
    }

    // Wait for a real channel to appear in the URL. Slack's native onboarding
    // never navigates to a channel (/client/TEAM/CHANNEL_ID), so the tour won't
    // start until the user actually reaches one — no matter how long it takes.
    // For the test harness (file:// URL, no channel), use a short timeout
    // so the smoke test finishes quickly.
    const timeout = location.protocol === "file:" ? 5000 : Infinity;
    const channel = await waitForElement(
      () => channelIdFromUrl(location.href),
      { timeout, interval: 500 }
    );

    if (!channel) {
      console.log("[HC] no channel — skipping auto-start");
      return;
    }

    if (st2 && !s2) {
      console.log("[HC] resuming from step", st2);
      Engine.resume();
    } else if (!s2) {
      console.log("[HC] first visit, starting tour");
      Engine.start(1);
    } else {
      console.log("[HC] seen but not completed, not starting");
    }
  }

  // Wait for DOM, then boot (Slack wait happens inside boot)
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => boot());
  } else {
    boot();
  }

  // ── Message listener (popup → content) ──────────────────────────
  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg?.type === "RESTART_TUTORIAL") {
        try {
          localStorage.removeItem(HC_GUIDE_SEEN);
          localStorage.removeItem(HC_GUIDE_COMPLETED);
          localStorage.removeItem(HC_GUIDE_STEP);
          localStorage.removeItem(HC_GUIDE_SUBSTEP);
        } catch (e) {}
        Engine.start(1);
        sendResponse({ ok: true });
        return; // sync response already sent
      }
      if (msg?.type === "STOP_TUTORIAL") {
        Engine.stop();
        sendResponse({ ok: true });
        return;
      }
      if (msg?.type === "STATUS") {
        let seen = null,
          completed = null,
          debug = null;
        try {
          seen = localStorage.getItem(HC_GUIDE_SEEN);
          completed = localStorage.getItem(HC_GUIDE_COMPLETED);
          debug = localStorage.getItem(HC_DEBUG);
        } catch (e) {}
        sendResponse({
          ok: true,
          seen: !!seen,
          completed: !!completed,
          step: Engine.active ? Engine.stepIndex : 0,
          debug: !!debug,
        });
        return;
      }
      if (msg?.type === "TOGGLE_DEBUG") {
        // If a boolean value is provided, honor it; otherwise flip.
        const next = typeof msg.value === "boolean" ? msg.value : !debugVisible;
        setDebugVisible(next);
        sendResponse({ ok: true, debug: debugVisible });
        return;
      }
    });
  }
})();
