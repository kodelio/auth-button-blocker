(function () {
  "use strict";

  const ns = globalThis.AuthButtonBlocker;
  const enabledToggle = document.getElementById("enabledToggle");
  const hostLabel = document.getElementById("hostLabel");
  const blockedCount = document.getElementById("blockedCount");
  const siteToggle = document.getElementById("siteToggle");
  const optionsButton = document.getElementById("optionsButton");
  const providerSummary = document.getElementById("providerSummary");

  let settings = ns.normalizeSettings();
  let activeTab = null;
  let activeHost = "";

  function t(key, replacements) {
    return ns.i18n.t(key, settings.language, replacements);
  }

  function getSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(null, (stored) => resolve(ns.normalizeSettings(stored)));
    });
  }

  function saveSettings(nextSettings) {
    settings = ns.normalizeSettings(nextSettings);
    return new Promise((resolve) => {
      chrome.storage.sync.set(settings, resolve);
    });
  }

  function getActiveTab() {
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve(tabs[0] || null));
    });
  }

  function getHost(tab) {
    if (!tab || !tab.url) {
      return "";
    }

    try {
      return new URL(tab.url).hostname;
    } catch (error) {
      return "";
    }
  }

  function isAllowedHere() {
    return activeHost && settings.allowlist.some((pattern) => ns.hostMatchesPattern(activeHost, pattern));
  }

  function sendToActiveTab(type, payload) {
    if (!activeTab || !activeTab.id || !activeHost) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      chrome.tabs.sendMessage(activeTab.id, Object.assign({ type }, payload || {}), (response) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(response || null);
      });
    });
  }

  function reloadActiveTab() {
    if (!activeTab || !activeTab.id) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      chrome.tabs.reload(activeTab.id, {}, resolve);
    });
  }

  function applySettingsToActiveTab() {
    return sendToActiveTab("AUTH_BUTTON_BLOCKER_SETTINGS_UPDATED", { settings });
  }

  function providerCount() {
    return ns.PROVIDERS.filter((provider) => settings.providers[provider.id] !== false).length;
  }

  function render(status) {
    ns.i18n.apply(document, settings.language);
    enabledToggle.checked = settings.enabled;
    hostLabel.textContent = activeHost || t("popup.unsupportedPage");
    blockedCount.textContent = status && typeof status.blockedInPage === "number" ? String(status.blockedInPage) : "0";

    const allowed = isAllowedHere();
    siteToggle.textContent = allowed ? t("popup.blockSite") : t("popup.allowSite");
    siteToggle.disabled = !activeHost;

    providerSummary.textContent = t("popup.providersActive", { count: providerCount() });
  }

  async function refresh() {
    settings = await getSettings();
    activeTab = await getActiveTab();
    activeHost = getHost(activeTab);
    const status = await sendToActiveTab("AUTH_BUTTON_BLOCKER_STATUS");
    render(status);
  }

  enabledToggle.addEventListener("change", async () => {
    await saveSettings(Object.assign({}, settings, { enabled: enabledToggle.checked }));
    const status = await applySettingsToActiveTab();

    if ((!status || !settings.enabled) && activeHost) {
      await reloadActiveTab();
      return;
    }

    render(status);
  });

  siteToggle.addEventListener("click", async () => {
    if (!activeHost) {
      return;
    }

    const allowlist = settings.allowlist.slice();
    const index = allowlist.findIndex((pattern) => ns.hostMatchesPattern(activeHost, pattern));

    const allowingSite = index < 0;

    if (!allowingSite) {
      allowlist.splice(index, 1);
    } else {
      allowlist.push(activeHost);
    }

    await saveSettings(Object.assign({}, settings, { allowlist }));
    const status = await applySettingsToActiveTab();

    if (!status || allowingSite) {
      await reloadActiveTab();
      return;
    }

    render(status);
  });

  optionsButton.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  refresh();
})();
