// Lightweight chrome.* shim for running content.js outside an extension.
// Only the surface area content.js actually uses is mocked.

window.__hcTestMode = true;

window.chrome = window.chrome || {};

chrome.runtime = chrome.runtime || {
  id: "test-harness",
  getURL: (path) => new URL("../" + path, location.href).toString(),
  onMessage: {
    _listeners: [],
    addListener(fn) { this._listeners.push(fn); }
  },
  sendMessage: () => {}
};

chrome.storage = chrome.storage || {
  local: {
    get: (k, cb) => cb({}),
    set: (_o, cb) => cb && cb(),
    remove: (_k, cb) => cb && cb()
  }
};

// Dispatch helper for tests to fake popup -> content_script messages.
window.__hcDispatch = function (msg) {
  for (const fn of chrome.runtime.onMessage._listeners) {
    try { fn(msg, {}, () => {}); } catch (e) { console.error(e); }
  }
};
