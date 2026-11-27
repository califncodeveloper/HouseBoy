# @house-boy/eslint-config

Shared reusable ESLint configuration for the House Boy monorepo.

## Available Configurations

- **`@house-boy/eslint-config` (or `/base`)**: Base rules applicable to all TypeScript/JavaScript projects in the workspace.
- **`@house-boy/eslint-config/node`**: Extended configuration for Node.js backend services with Node runtime globals.
- **`@house-boy/eslint-config/react`**: Extended configuration for React web frontend applications with browser globals.

## Extending in Applications

In your application's `eslint.config.js` or `eslint.config.mjs` (ESLint 9 Flat Config):

```javascript
import baseConfig from "@house-boy/eslint-config";
// or for Node.js apps:
// import nodeConfig from "@house-boy/eslint-config/node";
// or for React apps:
// import reactConfig from "@house-boy/eslint-config/react";

export default [
  ...baseConfig,
  {
    // Application-specific overrides
    rules: {
      "no-console": "warn",
    },
  },
];
```
