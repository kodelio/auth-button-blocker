(function (root) {
  "use strict";

  const ns = root.AuthButtonBlocker;

  let settings = ns.normalizeSettings();
  let initialized = false;
  let scanTimer = null;
  let observer = null;
  let blockedInPage = 0;

  function currentHost() {
    return root.location && root.location.hostname ? root.location.hostname.toLowerCase() : "";
  }

  function isAllowlisted() {
    const host = currentHost();
    return settings.allowlist.some((pattern) => ns.hostMatchesPattern(host, pattern));
  }

  function shouldRun() {
    return settings.enabled && !isAllowlisted();
  }

  function blockElement(element) {
    if (!element || !element.isConnected) {
      return;
    }

    blockedInPage += 1;
    element.remove();
  }

  function scanNow(rootNode) {
    if (!initialized || !document.documentElement) {
      return;
    }

    if (!shouldRun()) {
      return;
    }

    const results = ns.detector.scan(rootNode || document, settings);
    for (const result of results) {
      blockElement(result.element);
    }
  }

  function scheduleScan(rootNode, delay) {
    if (scanTimer) {
      clearTimeout(scanTimer);
    }

    scanTimer = setTimeout(() => {
      scanTimer = null;
      scanNow(rootNode || document);
    }, typeof delay === "number" ? delay : 80);
  }

  function startObserver() {
    if (observer || !document.documentElement) {
      return;
    }

    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList" && mutation.addedNodes.length) {
          scheduleScan(document, 80);
          return;
        }

        if (mutation.type === "attributes") {
          scheduleScan(mutation.target, 120);
          return;
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "aria-label",
        "class",
        "data-provider",
        "data-social-provider",
        "data-testid",
        "href",
        "id",
        "src",
        "title"
      ]
    });
  }

  function loadSettings(callback) {
    chrome.storage.sync.get(null, (stored) => {
      settings = ns.normalizeSettings(stored);
      initialized = true;
      callback();
    });
  }

  function statusPayload() {
    return {
      enabled: settings.enabled,
      allowlisted: isAllowlisted(),
      host: currentHost(),
      blockedInPage
    };
  }

  function scanStatus() {
    scanNow(document);
    return statusPayload();
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync") {
      return;
    }

    chrome.storage.sync.get(null, (stored) => {
      settings = ns.normalizeSettings(stored);
      scheduleScan(document, 0);
    });
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) {
      return false;
    }

    if (message.type === "AUTH_BUTTON_BLOCKER_SETTINGS_UPDATED") {
      settings = ns.normalizeSettings(message.settings);

      if (!shouldRun()) {
        sendResponse(statusPayload());
      } else {
        sendResponse(scanStatus());
      }
      return false;
    }

    if (message.type === "AUTH_BUTTON_BLOCKER_STATUS") {
      sendResponse(statusPayload());
      return false;
    }

    return false;
  });

  function boot() {
    loadSettings(() => {
      startObserver();
      scheduleScan(document, 0);
    });
  }

  if (document.documentElement) {
    boot();
  } else {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
