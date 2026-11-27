const baseConfig = require("./base");

/** @type {import('eslint').Linter.Config[]} */
const nodeConfig = [
  ...baseConfig,
  {
    languageOptions: {
      globals: {
        process: "readonly",
        __dirname: "readonly",
        __filename: "readonly",
        Buffer: "readonly",
      },
    },
    rules: {
      "no-process-exit": "warn",
    },
  },
];

module.exports = nodeConfig;
