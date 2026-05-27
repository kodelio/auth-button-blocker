(function (root) {
  "use strict";

  const ns = root.AuthButtonBlocker || {};

  const CANDIDATE_SELECTOR = [
    "button",
    "a[href]",
    "[role='button']",
    "input[type='button']",
    "input[type='submit']",
    "[onclick]",
    "[tabindex='0']",
    "[data-provider]",
    "[data-social-provider]",
    "[data-testid*='oauth' i]",
    "[data-testid*='social' i]",
    "[data-testid*='sso' i]",
    "[class*='oauth' i]",
    "[class*='social-login' i]",
    "[class*='sso' i]",
    "iframe[src]"
  ].join(",");

  const BLOCK_TARGET_SELECTOR = [
    "button",
    "a[href]",
    "[role='button']",
    "input[type='button']",
    "input[type='submit']",
    "[onclick]",
    "[tabindex='0']",
    "iframe[src]",
    "[data-provider]",
    "[data-social-provider]",
    "[class*='social-login' i]",
    "[class*='oauth' i]",
    "[class*='sso' i]"
  ].join(",");

  const INTERACTIVE_DESCENDANT_SELECTOR = [
    "button",
    "a[href]",
    "[role='button']",
    "input[type='button']",
    "input[type='submit']",
    "[onclick]",
    "[tabindex='0']",
    "iframe[src]"
  ].join(",");

  const ATTRIBUTE_NAMES = [
    "aria-label",
    "title",
    "alt",
    "value",
    "placeholder",
    "href",
    "src",
    "data-provider",
    "data-social-provider",
    "data-testid",
    "data-test",
    "data-cy",
    "class",
    "id",
    "name"
  ];

  const AUTH_TERMS = [
    "sign in",
    "signin",
    "sign-in",
    "log in",
    "login",
    "log-in",
    "sign up",
    "signup",
    "sign-up",
    "register",
    "registration",
    "continue with",
    "continue as",
    "connect with",
    "authenticate",
    "authorization",
    "authorize",
    "oauth",
    "openid",
    "single sign on",
    "single sign-on",
    "sso",
    "connexion",
    "se connecter",
    "connecter",
    "continuer avec",
    "s inscrire",
    "inscription",
    "compte",
    "iniciar sesion",
    "continuar con",
    "acceder con",
    "anmelden",
    "einloggen",
    "weiter mit",
    "entra con",
    "accedi con",
    "entrar com",
    "continuar com"
  ];

  const NON_AUTH_TERMS = [
    "share",
    "follow",
    "like",
    "tweet",
    "post to",
    "comment",
    "subscribe",
    "watch on",
    "view on",
    "open in",
    "download on",
    "play on",
    "social share",
    "page facebook",
    "suivre",
    "partager",
    "j aime",
    "voir sur"
  ];

  const AUTH_URL_HINTS = [
    "oauth",
    "openid",
    "authorize",
    "authorization",
    "signin",
    "sign_in",
    "sign-in",
    "login",
    "log_in",
    "log-in",
    "connect",
    "appleid",
    "sso"
  ];

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/['’`]/g, " ")
      .replace(/[_\-./]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const NORMALIZED_AUTH_TERMS = AUTH_TERMS.map(normalizeText);
  const NORMALIZED_NON_AUTH_TERMS = NON_AUTH_TERMS.map(normalizeText);

  function clip(value, maxLength) {
    const text = String(value || "");
    return text.length > maxLength ? text.slice(0, maxLength) : text;
  }

  function uniqueElements(elements) {
    return Array.from(new Set(elements.filter(Boolean)));
  }

  function elementMatches(element, selector) {
    try {
      return element && element.matches && element.matches(selector);
    } catch (error) {
      return false;
    }
  }

  function queryAll(rootNode, selector) {
    if (!rootNode || !rootNode.querySelectorAll) {
      return [];
    }

    try {
      return Array.from(rootNode.querySelectorAll(selector));
    } catch (error) {
      return [];
    }
  }

  function collectCandidates(rootNode) {
    const elements = [];

    if (rootNode && rootNode.nodeType === Node.ELEMENT_NODE && elementMatches(rootNode, CANDIDATE_SELECTOR)) {
      elements.push(rootNode);
    }

    elements.push(...queryAll(rootNode, CANDIDATE_SELECTOR));

    for (const element of elements.slice()) {
      if (element.shadowRoot) {
        elements.push(...collectCandidates(element.shadowRoot));
      }
    }

    return uniqueElements(elements);
  }

  function collectAttributes(element) {
    const values = [];

    for (const attr of ATTRIBUTE_NAMES) {
      const value = element.getAttribute && element.getAttribute(attr);
      if (value) {
        values.push(value);
      }
    }

    return values.join(" ");
  }

  function describeElement(element) {
    if (!element) {
      return { raw: "", normalized: "" };
    }

    const parts = [
      clip(element.textContent || "", 700),
      collectAttributes(element)
    ];

    const descriptiveChildren = queryAll(element, "img,svg,use,span,strong,em");
    for (const child of descriptiveChildren.slice(0, 20)) {
      parts.push(collectAttributes(child));
      if (child.textContent && child.textContent.length < 120) {
        parts.push(child.textContent);
      }
    }

    const raw = parts.filter(Boolean).join(" ");
    return {
      raw,
      normalized: normalizeText(raw)
    };
  }

  function describeContext(element) {
    const parts = [];
    let current = element && element.parentElement;
    let depth = 0;

    while (current && depth < 3) {
      parts.push(clip(current.textContent || "", 450));
      parts.push(collectAttributes(current));
      current = current.parentElement;
      depth += 1;
    }

    const raw = parts.filter(Boolean).join(" ");
    return {
      raw,
      normalized: normalizeText(raw)
    };
  }

  function containsTerm(normalizedText, terms) {
    if (!normalizedText) {
      return false;
    }

    const padded = " " + normalizedText + " ";
    return terms.some((term) => term && padded.includes(" " + term + " "));
  }

  function containsProviderToken(normalizedText, token) {
    const normalizedToken = normalizeText(token);

    if (!normalizedText || !normalizedToken || normalizedToken.length < 3) {
      return false;
    }

    const padded = " " + normalizedText + " ";
    return padded.includes(" " + normalizedToken + " ");
  }

  function containsDomain(rawText, domain) {
    return String(rawText || "").toLowerCase().includes(String(domain || "").toLowerCase());
  }

  function hasAuthUrl(rawText) {
    const lower = String(rawText || "").toLowerCase();
    return AUTH_URL_HINTS.some((hint) => lower.includes(hint));
  }

  function providerMatch(provider, ownDescription, contextDescription) {
    const ownRaw = ownDescription.raw;
    const ownNormalized = ownDescription.normalized;

    const tokenHit = provider.tokens.some((token) => containsProviderToken(ownNormalized, token));
    const domainHit = provider.domains.some((domain) => containsDomain(ownRaw, domain));
    const urlHit = domainHit && hasAuthUrl(ownRaw);

    return {
      matched: tokenHit || domainHit,
      tokenHit,
      domainHit,
      urlHit
    };
  }

  function looksInteractive(element) {
    return elementMatches(element, BLOCK_TARGET_SELECTOR);
  }

  function containsMultipleActions(element) {
    return queryAll(element, INTERACTIVE_DESCENDANT_SELECTOR).length > 1;
  }

  function thresholdFor(settings) {
    if (settings.sensitivity === "strict") {
      return 3;
    }

    if (settings.sensitivity === "cautious") {
      return 5;
    }

    return 4;
  }

  function scoreCandidate(element, provider, settings) {
    const own = describeElement(element);
    const context = describeContext(element);
    const combinedNormalized = normalizeText(own.raw + " " + context.raw);
    const match = providerMatch(provider, own, context);

    if (!match.matched) {
      return null;
    }

    let score = 0;
    if (match.tokenHit) {
      score += 2;
    }
    if (match.domainHit) {
      score += 2;
    }
    if (match.urlHit) {
      score += 2;
    }
    if (containsTerm(own.normalized, NORMALIZED_AUTH_TERMS)) {
      score += 3;
    } else if (containsTerm(combinedNormalized, NORMALIZED_AUTH_TERMS)) {
      score += 2;
    }
    if (looksInteractive(element)) {
      score += 1;
    }

    const ownHasAuth = containsTerm(own.normalized, NORMALIZED_AUTH_TERMS);
    if (containsTerm(own.normalized, NORMALIZED_NON_AUTH_TERMS)) {
      score -= 3;
    } else if (!ownHasAuth && containsTerm(context.normalized, NORMALIZED_NON_AUTH_TERMS)) {
      score -= 1;
    }

    return {
      providerId: provider.id,
      providerLabel: provider.label,
      score,
      shouldBlock: score >= thresholdFor(settings)
    };
  }

  function findBlockTarget(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    if (elementMatches(element, BLOCK_TARGET_SELECTOR)) {
      return element;
    }

    const closest = element.closest && element.closest(BLOCK_TARGET_SELECTOR);
    return closest || element;
  }

  function addResult(results, element, reason) {
    const target = findBlockTarget(element);
    if (!target || !target.isConnected) {
      return;
    }

    if (!results.has(target)) {
      results.set(target, []);
    }

    results.get(target).push(reason);
  }

  function applyCustomSelectorRules(rootNode, settings, results) {
    const rules = settings.customRules.filter((rule) => rule.enabled && rule.type === "selector");

    for (const rule of rules) {
      let matches = [];

      try {
        matches = queryAll(rootNode, rule.pattern);
        if (rootNode.nodeType === Node.ELEMENT_NODE && elementMatches(rootNode, rule.pattern)) {
          matches.unshift(rootNode);
        }
      } catch (error) {
        matches = [];
      }

      for (const element of matches) {
        addResult(results, element, {
          type: "custom-selector",
          label: rule.name || rule.pattern,
          score: 99
        });
      }
    }
  }

  function scan(rootNode, settings) {
    const safeSettings = ns.normalizeSettings ? ns.normalizeSettings(settings) : settings;
    const results = new Map();
    const providers = (ns.PROVIDERS || []).filter((provider) => safeSettings.providers[provider.id] !== false);

    applyCustomSelectorRules(rootNode, safeSettings, results);

    for (const candidate of collectCandidates(rootNode)) {
      if (!candidate || !candidate.isConnected) {
        continue;
      }

      if (containsMultipleActions(candidate)) {
        continue;
      }

      for (const provider of providers) {
        const score = scoreCandidate(candidate, provider, safeSettings);
        if (score && score.shouldBlock) {
          addResult(results, candidate, {
            type: "provider",
            label: score.providerLabel,
            score: score.score
          });
          break;
        }
      }

    }

    return Array.from(results, ([element, reasons]) => ({ element, reasons }));
  }

  root.AuthButtonBlocker = Object.assign(root.AuthButtonBlocker || {}, {
    detector: {
      normalizeText,
      scan,
      scoreCandidate,
      collectCandidates
    }
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.AuthButtonBlocker;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
