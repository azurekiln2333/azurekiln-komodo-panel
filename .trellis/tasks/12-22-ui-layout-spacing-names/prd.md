# Fix panel layout, spacing and raw resource IDs

## User-reported defects

1. Stack detail header: title, state and server render one letter per line.
2. Stack detail header: quick action buttons run off the right edge of the screen.
3. Stack detail header: the server shows its raw ID instead of its name.
4. Stack info blocks (name, description, tags, empty state) have no spacing and stick together.
5. Stacks list, Source column: shows the linked repo's ID (joined to the branch) instead of the repo name.
6. Every other page must be checked for the same kinds of defect.
7. Stack detail page: two identical action rows. The user wants one row, in its own block near the top, and the other removed.

8. Containers page: huge icons of uneven size fill the name, image and volume cells, the text is not visible, and the page shows very little information.

9. Duplicated controls, removal approved by the user on 2026-12-22: the second delete button on the Deployment page, the second tag row in the info card (its remove icon has no handler), and the outer Config / Alerts / Updates tab bar where the type's own tabs already include Alerts and Updates.

## Confirmed causes

- The retired `base.css` sized `.icon` to 16px. WebUI only defines `.ak-icon` and its size variants, so `<svg class="icon">` has no size and fills its container. This causes 8 through `components/docker/DockerLink.vue`. On main, `class="icon"` appears on 43 lines in 29 files.

- `web/src/ui/EntityHeader.vue`: `.entity-header-main` can shrink to 0 while `.entity-header-actions` is `flex: 0 0 auto`. A long action row squeezes the title and overflows. This explains 1 and 2.
- `web/src/resources/stack/StackHeader.vue`: prints `serverId` and `swarmId` directly.
- Source column renders through `web/src/components/common/FileSource.vue`, which must resolve `linked_repo` to a name. `sourceLabel()` in `StackTable.vue` also returns the ID, so sorting uses it.

- `resources/stack/index.ts` registers `StackHeader` under `Info`, so `ResourcePage` renders the whole header inside one narrow `.rp-info-grid` cell. This is the main cause of 1 and 2; the `EntityHeader` flex rules make it worse.
- `StackHeader` actions and the bundle's `Executions` hold the same 9 buttons. Keep `Executions`, remove the row in `StackHeader`, and render the Stack's actions card directly below the page header. Other resource types keep their section order.
- `resources/deployment/index.ts` maps 6 `Executions` keys to the same `DeploymentExecutions` component, so the full button group renders 6 times. Render it once.

## Lead to verify

- `web/src/styles/index.css` no longer imports the old base, shell, dialogs and console sheets. A template class defined neither in `@azurekiln/webui` nor in the component's own style has no effect. Check whether this causes 4.

## Scope

Only fix layout, spacing, overflow, wrapping and raw-ID display. Keep every feature, button, column, filter, wording and default. Do not redesign.

## Acceptance

- [ ] Defects 1 to 5 and 7 are fixed; all 9 Stack actions appear exactly once.
- [ ] Deployment actions appear exactly once.
- [ ] No undefined `.icon` class remains; container names, images, ports and volumes are readable with evenly sized icons.
- [ ] No page scrolls horizontally at 320, 768, 1024, 1400 and 1920 px; wide tables scroll inside their own container.
- [ ] Header actions wrap and stay reachable; titles stay readable.
- [ ] Resource references show names and link to the resource; a deleted or unreadable resource has a readable fallback.
- [ ] No template uses a layout class that has no definition; a test guards this.
- [ ] Typecheck, tests, API and i18n audits, and build pass.
- [ ] Pages checked in a real browser against a mock Core, with screenshots.
