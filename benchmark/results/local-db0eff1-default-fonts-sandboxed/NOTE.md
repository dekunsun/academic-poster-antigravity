Made in the development container at commit `db0eff1` by the unprivileged user `nobody`, so that Chromium's
sandbox could start (`chromium_sandbox: on` in every row). Fonts: the container's own (Inter, Latin Modern Math).
Nothing in the rows was edited.

Against `local-61a6cad-default-fonts-sandboxed`: no scenario changed its status and no verdict of the plugin
changed. 4 of 354 rendered scenarios are laid out differently, each a page that had a figure under 8% of the page
height:

| Scenario | Smallest figure, % of page height | Body type |
|---|---|---|
| `L2-render-AP-007-b-48x36in-best` | 5.78 → 8.04 | 33.2 → 30.6 pt |
| `L2-render-AP-011-d-A1-portrait-best` (planted wall of text, refused before and after) | 0 → 4.21 | 12.6 pt both |
| `L2-render-AP-011-e-A0-landscape-best` | 7.72 → 8.44 | 30.9 → 28.4 pt |
| `L2-render-AP-012-a-A0-landscape-best` | 7.72 → 8.44 | 30.9 → 28.4 pt |
