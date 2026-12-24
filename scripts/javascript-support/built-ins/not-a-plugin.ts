/** What the lists hold that no plugin's code can or should use, with the reason. */
export const NOT_A_PLUGINS: Readonly<Record<string, string>> = {
  "Dynamic Code Brand Checks": "about pages with Trusted Types; a plugin's Node has none",
  "Redeclarable global eval-introduced vars":
    "about scripts; a plugin is made of modules, which declare nothing global",
  with: "modules are strict code, which has no `with`",
  "arguments-callee": "modules are strict code, where `arguments.callee` throws",
  "functions-caller-arguments": "modules are strict code, where `caller` and `arguments` of a function throw",
  "import-assertions": "the form before import attributes, which engines took out: write `with` instead of `assert`",
  "import-defer": "not finished: stage 3 of TC39, and no engine has it",
  "bigint-math": "not finished: a proposal no engine has",
  "css-modules":
    "not finished in browsers, and no part of JavaScript: an import of a `.css` file registers its stylesheet",
  "retriable-module-loading": "about modules that come over the network",
  "js-modules-workers": "about a browser's workers: a plugin's are those of `node:worker_threads`",
  "js-modules-service-workers": "about a browser's service workers"
};
