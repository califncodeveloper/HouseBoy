/** @type {import('eslint').Linter.Config[]} */
const baseConfig = [
  {
    rules: {
      "no-unused-vars": "off",
      "prefer-const": "error",
      "no-var": "error",
      "eqeqeq": ["error", "always", { null: "ignore" }],
      "no-throw-literal": "error",
    },
  },
];

module.exports = baseConfig;
