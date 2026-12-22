# Design

- Fix shared causes in shared components; do not patch the same defect page by page.
- `EntityHeader`: the row wraps, the title area keeps a usable minimum width, and actions wrap within the available width.
- Names: use `ResourceLink`, or the name already returned in the list item. Sorting uses the displayed name.
- Styles: use `ak-*` classes and tokens. Do not restore the retired sheets and do not hardcode colors.
- Guard: a test collects classes defined in WebUI and component styles, then reports undefined classes used in templates. Classes used only as script or test hooks go in a short explicit allowlist.
- File ownership is exclusive. A change needed in another owner's file goes in the report.
