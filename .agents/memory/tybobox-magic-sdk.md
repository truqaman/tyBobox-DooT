---
name: tyBoBox magic-sdk Replit blocker
description: magic-sdk (Magic.link) cannot be installed in this Replit env due to blocked transitive dep es5-ext — stub pattern used instead.
---

# magic-sdk Installation Blocker

**Rule:** Do not install `magic-sdk` via pnpm in this workspace — its transitive dependency `es5-ext@0.10.64` is blocked by the Replit package firewall (403 Forbidden).

**Why:** `magic-sdk` → `@magic-sdk/provider` → `yaeti` → `es5-ext`. This chain hits a package-firewall block on the Replit package proxy.

**How to apply:** Use the stub in `artifacts/frontend/src/lib/magic.ts`. It gracefully degrades to a demo wallet in dev. In production (outside Replit), install `magic-sdk` normally and replace the stub with the real SDK calls (all call sites are already written and commented in the stub file).

**Workaround for prod deploy:** `pnpm --filter @workspace/frontend add magic-sdk` works fine outside the Replit sandbox.
