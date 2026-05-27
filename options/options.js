(function () {
  "use strict";

  const ns = globalThis.AuthButtonBlocker;
  const enabled = document.getElementById("enabled");
  const saveStatus = document.getElementById("saveStatus");
  const providerList = document.getElementById("providerList");
  const secondaryProviderList = document.getElementById("secondaryProviderList");
  const secondaryProviderSummary = document.getElementById("secondaryProviderSummary");
  const ruleForm = document.getElementById("ruleForm");
  const ruleName = document.getElementById("ruleName");
  const rulePattern = document.getElementById("rulePattern");
  const customRules = document.getElementById("customRules");
  const rulesSection = document.getElementById("rules");
  const rulesCount = document.getElementById("rulesCount");
  const siteForm = document.getElementById("siteForm");
  const sitePattern = document.getElementById("sitePattern");
  const allowlist = document.getElementById("allowlist");
  const sitesSection = document.getElementById("sites");
  const allowlistCount = document.getElementById("allowlistCount");
  const resetButton = document.getElementById("resetButton");
  const languageSelect = document.getElementById("languageSelect");

  let settings = ns.normalizeSettings();
  let saveTimer = null;
  let statusKey = "status.ready";
  const primaryProviderIds = new Set(["google", "apple", "facebook"]);

  function t(key, replacements) {
    return ns.i18n.t(key, settings.language, replacements);
  }

  function setStatus(key) {
    statusKey = key;
    saveStatus.textContent = t(key);
  }

  function getSettings() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(null, (stored) => resolve(ns.normalizeSettings(stored)));
    });
  }

  function persist(nextSettings) {
    settings = ns.normalizeSettings(nextSettings);
    setStatus("status.saving");

    return new Promise((resolve) => {
      chrome.storage.sync.set(settings, () => {
        setStatus("status.saved");
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => setStatus("status.ready"), 1400);
        resolve();
      });
    });
  }

  function providerIsEnabled(provider) {
    return settings.providers[provider.id] !== false;
  }

  function renderBehavior() {
    enabled.checked = settings.enabled;
    languageSelect.value = settings.language;
  }

  function renderLanguageOptions() {
    if (languageSelect.options.length) {
      return;
    }

    for (const language of ns.i18n.LANGUAGES) {
      const option = document.createElement("option");
      option.value = language.code;
      option.textContent = language.label;
      languageSelect.append(option);
    }
  }

  function renderProviders() {
    providerList.replaceChildren();
    secondaryProviderList.replaceChildren();

    for (const provider of ns.PROVIDERS) {
      const label = document.createElement("label");
      label.className = "provider-toggle";

      const span = document.createElement("span");
      span.textContent = provider.label;

      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = providerIsEnabled(provider);
      input.addEventListener("change", () => {
        const providers = Object.assign({}, settings.providers, {
          [provider.id]: input.checked
        });
        persist(Object.assign({}, settings, { providers }));
      });

      label.append(span, input);
      (primaryProviderIds.has(provider.id) ? providerList : secondaryProviderList).append(label);
    }

    const secondaryCount = ns.PROVIDERS.length - primaryProviderIds.size;
    secondaryProviderSummary.textContent = "Microsoft, GitHub + " + String(Math.max(0, secondaryCount - 2));
  }

  function renderCustomRules() {
    customRules.replaceChildren();
    rulesCount.textContent = String(settings.customRules.length);

    if (settings.customRules.length) {
      rulesSection.open = true;
    }

    if (!settings.customRules.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = t("empty.noRules");
      customRules.append(empty);
      return;
    }

    for (const rule of settings.customRules) {
      const row = document.createElement("div");
      row.className = "list-row";

      const content = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = rule.name || rule.pattern;

      const detail = document.createElement("small");
      detail.textContent = t("detail.cssSelector", {
        value: rule.pattern
      });

      content.append(title, detail);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ghost danger";
      remove.textContent = t("action.remove");
      remove.addEventListener("click", () => {
        const customRulesNext = settings.customRules.filter((item) => item.id !== rule.id);
        persist(Object.assign({}, settings, { customRules: customRulesNext })).then(render);
      });

      row.append(content, remove);
      customRules.append(row);
    }
  }

  function renderAllowlist() {
    allowlist.replaceChildren();
    allowlistCount.textContent = String(settings.allowlist.length);

    if (settings.allowlist.length) {
      sitesSection.open = true;
    }

    if (!settings.allowlist.length) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = t("empty.noSites");
      allowlist.append(empty);
      return;
    }

    for (const pattern of settings.allowlist) {
      const row = document.createElement("div");
      row.className = "list-row";

      const content = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = pattern;

      const detail = document.createElement("small");
      detail.textContent = t("detail.siteAllowed");

      content.append(title, detail);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ghost danger";
      remove.textContent = t("action.remove");
      remove.addEventListener("click", () => {
        const allowlistNext = settings.allowlist.filter((item) => item !== pattern);
        persist(Object.assign({}, settings, { allowlist: allowlistNext })).then(render);
      });

      row.append(content, remove);
      allowlist.append(row);
    }
  }

  function render() {
    ns.i18n.apply(document, settings.language);
    saveStatus.textContent = t(statusKey);
    renderLanguageOptions();
    renderBehavior();
    renderProviders();
    renderCustomRules();
    renderAllowlist();
  }

  enabled.addEventListener("change", () => {
    persist(Object.assign({}, settings, { enabled: enabled.checked }));
  });

  languageSelect.addEventListener("change", () => {
    persist(Object.assign({}, settings, { language: languageSelect.value })).then(render);
  });

  ruleForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const pattern = rulePattern.value.trim();
    if (!pattern) {
      return;
    }

    const customRules = settings.customRules.concat({
      id: String(Date.now()),
      name: ruleName.value.trim() || pattern,
      type: "selector",
      pattern,
      enabled: true
    });

    ruleName.value = "";
    rulePattern.value = "";
    persist(Object.assign({}, settings, { customRules })).then(render);
  });

  siteForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const domain = sitePattern.value.trim();
    if (!domain) {
      return;
    }

    const normalized = ns.normalizeDomain(domain);
    const allowlistNext = settings.allowlist.concat(normalized || domain);
    sitePattern.value = "";
    persist(Object.assign({}, settings, { allowlist: allowlistNext })).then(render);
  });

  resetButton.addEventListener("click", () => {
    persist(ns.DEFAULT_SETTINGS).then(render);
  });

  getSettings().then((stored) => {
    settings = stored;
    render();
  });
})();
