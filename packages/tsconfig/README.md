# @house-boy/tsconfig

Shared TypeScript configurations for the House Boy monorepo.

## Available Configurations

- **`base.json`**: Base compiler options shared across all packages and applications (strict mode, ES2022 target, source maps, declarations).
- **`node.json`**: Extends `base.json` for Node.js 22 server-side applications (Express, Prisma) using `NodeNext` module resolution.
- **`react.json`**: Extends `base.json` for modern React 19 web applications (Vite) using `bundler` module resolution and JSX support.

## Usage

In your workspace `tsconfig.json`:

```json
{
  "extends": "@house-boy/tsconfig/node.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*"]
}
```
