import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import js from "@eslint/js";
import { fixupPluginRules } from "@eslint/compat";
import prettierPlugin from "eslint-plugin-prettier";
import prettierConfig from "eslint-config-prettier";
import cssModulesPlugin from "eslint-plugin-css-modules";

const config = [
  // Global ignores
  {
    ignores: [
      "**/dist/**",
      "**/build/**",
      "**/.next/**",
      "**/coverage/**",
      "**/public/**",
      "**/*.min.js",
      "types/generated",
      "node_modules/",
    ],
  },
  // Base configs
  js.configs.recommended,
  ...nextCoreWebVitals,
  ...nextTypescript,
  prettierConfig,
  {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: {
        test: "writable",
        expect: "writable",
        process: "readable",
      },
    },
    settings: {
      react: { version: "detect" },
    },
    plugins: {
      prettier: prettierPlugin,
      "css-modules": fixupPluginRules(cssModulesPlugin),
    },
    rules: {
      "prettier/prettier": "error",
      "css-modules/no-undef-class": "error",
      "react/jsx-no-target-blank": "error",
      "react/no-unknown-property": "error",
      "react/prop-types": "error",
      "react/react-in-jsx-scope": "off",
      curly: "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": "error",
      "@typescript-eslint/no-unused-expressions": "error",
      "no-restricted-syntax": [
        "error",
        "FunctionExpression",
        "FunctionDeclaration",
      ],
      /**
       * New errors after migration. Disabled for now, consider enabling if we want to comply
       */
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/preserve-manual-memoization": "off",
    },
  },
  {
    // Node preload/CLI scripts must stay CommonJS (e.g. loaded via
    // `--require`), so `require()` is allowed here.
    files: ["scripts/**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
];

export default config;
