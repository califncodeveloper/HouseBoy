const baseConfig = require("./base");

/** @type {import('eslint').Linter.Config[]} */
const reactConfig = [
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        window: "readonly",
        document: "readonly",
        navigator: "readonly",
      },
    },
    rules: {
      "no-alert": "warn",
    },
  },
];

module.exports = reactConfig;
