(function (root) {
  "use strict";

  const PROVIDERS = [
    {
      id: "google",
      label: "Google",
      defaultEnabled: true,
      tokens: ["google", "google account", "compte google"],
      domains: ["accounts.google.com", "oauth2.googleapis.com", "apis.google.com"]
    },
    {
      id: "facebook",
      label: "Facebook",
      defaultEnabled: true,
      tokens: ["facebook", "fb login", "meta account", "compte facebook"],
      domains: ["facebook.com", "connect.facebook.net"]
    },
    {
      id: "apple",
      label: "Apple",
      defaultEnabled: true,
      tokens: ["apple", "apple id", "icloud", "compte apple"],
      domains: ["appleid.apple.com"]
    },
    {
      id: "microsoft",
      label: "Microsoft",
      defaultEnabled: true,
      tokens: ["microsoft", "outlook", "hotmail", "live account", "compte microsoft"],
      domains: ["login.microsoftonline.com", "login.live.com", "microsoftonline.com"]
    },
    {
      id: "github",
      label: "GitHub",
      defaultEnabled: true,
      tokens: ["github", "git hub"],
      domains: ["github.com/login", "github.com/oauth", "githubusercontent.com"]
    },
    {
      id: "x",
      label: "X / Twitter",
      defaultEnabled: true,
      tokens: ["twitter", "x-twitter", "compte twitter"],
      domains: ["twitter.com", "x.com"]
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      defaultEnabled: true,
      tokens: ["linkedin", "linked in"],
      domains: ["linkedin.com", "licdn.com"]
    },
    {
      id: "amazon",
      label: "Amazon",
      defaultEnabled: true,
      tokens: ["amazon", "amazon account", "compte amazon"],
      domains: ["amazon.com/ap", "amazon.co.uk/ap", "amazon.fr/ap"]
    },
    {
      id: "yahoo",
      label: "Yahoo",
      defaultEnabled: true,
      tokens: ["yahoo", "yahoo account", "compte yahoo"],
      domains: ["login.yahoo.com", "api.login.yahoo.com"]
    },
    {
      id: "discord",
      label: "Discord",
      defaultEnabled: true,
      tokens: ["discord", "discord account", "compte discord"],
      domains: ["discord.com/oauth", "discordapp.com/oauth"]
    },
    {
      id: "slack",
      label: "Slack",
      defaultEnabled: true,
      tokens: ["slack", "workspace slack"],
      domains: ["slack.com/oauth", "slack.com/openid"]
    },
    {
      id: "gitlab",
      label: "GitLab",
      defaultEnabled: true,
      tokens: ["gitlab", "git lab"],
      domains: ["gitlab.com/oauth", "gitlab.com/users/auth"]
    },
    {
      id: "tiktok",
      label: "TikTok",
      defaultEnabled: true,
      tokens: ["tiktok", "tik tok"],
      domains: ["tiktok.com/auth", "open.tiktokapis.com"]
    },
    {
      id: "twitch",
      label: "Twitch",
      defaultEnabled: true,
      tokens: ["twitch"],
      domains: ["id.twitch.tv", "twitch.tv/oauth"]
    },
    {
      id: "okta",
      label: "Okta",
      defaultEnabled: false,
      tokens: ["okta"],
      domains: ["okta.com", "okta-emea.com", "oktapreview.com"]
    },
    {
      id: "auth0",
      label: "Auth0",
      defaultEnabled: false,
      tokens: ["auth0"],
      domains: ["auth0.com", "auth0usercontent.com"]
    }
  ];

  const DEFAULT_PROVIDER_STATE = PROVIDERS.reduce((state, provider) => {
    state[provider.id] = provider.defaultEnabled !== false;
    return state;
  }, {});

  const DEFAULT_SETTINGS = {
    version: 1,
    enabled: true,
    language: "en",
    providers: DEFAULT_PROVIDER_STATE,
    allowlist: [],
    customRules: []
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeList(value) {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .map((entry) => String(entry || "").trim())
      .filter(Boolean)
      .filter((entry, index, list) => list.indexOf(entry) === index);
  }

  function normalizeCustomRules(value) {
    if (!Array.isArray(value)) {
      return [];
    }

    return value
      .filter((rule) => rule && rule.type === "selector")
      .map((rule) => ({
        id: String(rule && rule.id ? rule.id : Date.now() + Math.random()),
        name: String(rule && rule.name ? rule.name : "Règle personnalisée").trim(),
        type: "selector",
        pattern: String(rule && rule.pattern ? rule.pattern : "").trim(),
        enabled: !(rule && rule.enabled === false)
      }))
      .filter((rule) => rule.pattern);
  }

  function normalizeSettings(raw) {
    const input = raw && typeof raw === "object" ? raw : {};
    const settings = Object.assign(clone(DEFAULT_SETTINGS), input);

    settings.enabled = input.enabled !== false;
    settings.language = root.AuthButtonBlocker && root.AuthButtonBlocker.i18n
      ? root.AuthButtonBlocker.i18n.languageCode(input.language)
      : String(input.language || "en");
    delete settings.mode;
    settings.sensitivity = "balanced";

    settings.providers = Object.assign(
      {},
      DEFAULT_PROVIDER_STATE,
      input.providers && typeof input.providers === "object" ? input.providers : {}
    );

    for (const provider of PROVIDERS) {
      settings.providers[provider.id] = settings.providers[provider.id] !== false;
    }

    settings.allowlist = normalizeList(input.allowlist);
    settings.customRules = normalizeCustomRules(input.customRules);

    return settings;
  }

  function normalizeDomain(value) {
    const raw = String(value || "").trim().toLowerCase();
    if (!raw) {
      return "";
    }

    const withProtocol = raw.includes("://") ? raw : "https://" + raw;

    try {
      return new URL(withProtocol).hostname.replace(/^\*\./, "");
    } catch (error) {
      return raw
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .replace(/^\*\./, "");
    }
  }

  function hostMatchesPattern(host, pattern) {
    const normalizedHost = normalizeDomain(host);
    const rawPattern = String(pattern || "").trim().toLowerCase();
    const normalizedPattern = normalizeDomain(rawPattern);

    if (!normalizedHost || !normalizedPattern) {
      return false;
    }

    if (rawPattern.startsWith("*.")) {
      return normalizedHost === normalizedPattern || normalizedHost.endsWith("." + normalizedPattern);
    }

    return normalizedHost === normalizedPattern || normalizedHost.endsWith("." + normalizedPattern);
  }

  root.AuthButtonBlocker = Object.assign(root.AuthButtonBlocker || {}, {
    PROVIDERS,
    DEFAULT_SETTINGS,
    normalizeSettings,
    hostMatchesPattern,
    normalizeDomain
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AuthButtonBlocker;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
