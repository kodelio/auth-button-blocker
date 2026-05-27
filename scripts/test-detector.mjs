import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

globalThis.Node = { ELEMENT_NODE: 1 };

require("../src/providers.js");
require("../src/detector.js");

const ns = globalThis.AuthButtonBlocker;
const candidateSelector = "button";

assert.equal(ns.normalizeSettings({ mode: "hide" }).mode, undefined);

function createButton(text, parentElement) {
  return {
    nodeType: Node.ELEMENT_NODE,
    isConnected: true,
    textContent: text,
    parentElement,
    shadowRoot: null,
    getAttribute() {
      return "";
    },
    matches(selector) {
      return selector.includes(candidateSelector);
    },
    closest() {
      return this;
    },
    querySelectorAll() {
      return [];
    }
  };
}

const group = {
  textContent: "Continue with Google Continue with email",
  parentElement: null,
  getAttribute() {
    return "";
  }
};

const googleButton = createButton("Continue with Google", group);
const emailButton = createButton("Continue with email", group);
group.nodeType = Node.ELEMENT_NODE;
group.isConnected = true;
group.shadowRoot = null;
group.matches = (selector) => selector.includes("social-login");
group.closest = () => group;
group.querySelectorAll = (selector) => selector.includes("button") ? [googleButton, emailButton] : [];
group.getAttribute = (name) => name === "class" ? "social-login" : "";

const root = {
  querySelectorAll() {
    return [group, googleButton, emailButton];
  }
};
const legacyKeywordSettings = ns.normalizeSettings({
  providers: Object.fromEntries(ns.PROVIDERS.map((provider) => [provider.id, false])),
  customRules: [{
    id: "google-rule",
    name: "Google",
    type: "text",
    pattern: "google",
    enabled: true
  }]
});

assert.deepEqual(legacyKeywordSettings.customRules, []);

const legacyKeywordMatches = ns.detector.scan(root, legacyKeywordSettings).map((result) => result.element.textContent);

assert.deepEqual(legacyKeywordMatches, []);

const googleOnly = ns.normalizeSettings({
  providers: Object.fromEntries(ns.PROVIDERS.map((provider) => [provider.id, provider.id === "google"])),
  customRules: []
});
const providerMatches = ns.detector.scan(root, googleOnly).map((result) => result.element.textContent);

assert.deepEqual(providerMatches, ["Continue with Google"]);

const gmailButton = createButton("Gmail", {
  textContent: "Sign in account actions",
  parentElement: null,
  getAttribute() {
    return "";
  }
});
const gmailPageRoot = {
  querySelectorAll() {
    return [gmailButton];
  }
};
const gmailMatches = ns.detector.scan(gmailPageRoot, googleOnly).map((result) => result.element.textContent);

assert.deepEqual(gmailMatches, []);

const selectorRoot = {
  querySelectorAll(selector) {
    return selector === ".oauth-google" ? [googleButton] : [group, googleButton, emailButton];
  }
};
const customSelectorOnly = ns.normalizeSettings({
  providers: Object.fromEntries(ns.PROVIDERS.map((provider) => [provider.id, false])),
  customRules: [{
    id: "google-selector",
    name: "Google selector",
    type: "selector",
    pattern: ".oauth-google",
    enabled: true
  }]
});
const selectorMatches = ns.detector.scan(selectorRoot, customSelectorOnly).map((result) => result.element.textContent);

assert.deepEqual(selectorMatches, ["Continue with Google"]);
console.log("Keyword rules and Gmail false positives are disabled; explicit selectors remain available.");
