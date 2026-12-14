// ESLint konfiguracija za MegaLinter (JAVASCRIPT_ES, JSX_ESLINT).
// Samostojna (brez uvozov), ker MegaLinter teče v svojem vsebniku brez node_modules
// projekta. Dopolnjuje projektni konfiguraciji frontend/ in backend/ (ki tečeta v jobu
// lint) s preverjanji potencialnih napak in vzdržljivosti; preverja samo spremenjene datoteke.
export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "megalinter-reports/**",
      "e2e/test-results/**",
      "e2e/playwright-report/**",
      ".semgrep/**"
    ]
  },
  {
    files: ["**/*.{js,mjs,cjs,jsx}"],
    linterOptions: {
      reportUnusedDisableDirectives: "error"
    },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } }
    },
    rules: {
      // Potencialne napake: nedosegljiva koda in obravnava izjem.
      "no-unreachable": "error",
      "no-unreachable-loop": "error",
      "no-unsafe-finally": "error",
      "no-useless-catch": "error",
      "no-empty": ["error", { allowEmptyCatch: false }],
      "no-ex-assign": "error",
      "no-async-promise-executor": "error",
      "no-promise-executor-return": "error",
      "no-unsafe-optional-chaining": "error",
      "no-constant-condition": "error",
      "no-fallthrough": "error",
      "no-dupe-keys": "error",
      "no-self-compare": "error",
      "prefer-promise-reject-errors": "error",
      // Vzdržljivost: neuporabljene spremenljivke in kompleksnost.
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrors: "all", caughtErrorsIgnorePattern: "^_" }],
      "no-unused-private-class-members": "error",
      complexity: ["error", 25],
      "max-depth": ["error", 4],
      "max-params": ["error", 5],
      "max-nested-callbacks": ["error", 4]
    }
  }
];
