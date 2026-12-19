# Frontend Type Safety Guidelines

## Strict TypeScript Configuration

- `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`, `isolatedModules: true`.
- Path alias: `@/* -> web/src/*`.

## Komodo Client Types (`web/src/api/komodo-client/`)

- Vendored directly from `E:\MyNewProjects\ServerProjects\komodo-main\client\core\ts\src\` (`types.ts`, `responses.ts`, `terminal.ts`, `lib.ts`).
- Do NOT hand-rewrite or weaken Komodo request/response types. Always import `Types`, `ReadResponses`, `WriteResponses`, `ExecuteResponses`, `RequestError` from `@/api/komodo-client`.
- Resource-generic helpers (`ResourceComponents` registry) may use an explicit narrow type alias (`ResourceTypeDependent`) only at dynamic dispatch boundaries (`List${type}s` / `Get${type}` / `Update${type}`).

## i18n Key Safety

- `zh-CN.ts` is the canonical schema source (`export type TranslationKey = keyof typeof zhCN` or nested dot-key union).
- Both `zh-TW.ts` and `en.ts` MUST be typed `satisfies Record<TranslationKey, string>` so `tsc --noEmit` immediately catches any missing or extra translation key across all three languages!
- Parameter interpolation uses typed placeholders (e.g., `t('dashboard.serverCount', { count: 5 })`).
