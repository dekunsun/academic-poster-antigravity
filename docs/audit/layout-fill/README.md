# Evidence for the layout-fill change

What the main benchmark showed about the first build of the inner-width fit, which was pushed and then
replaced (`benchmark/findings/auto-layout-short-half-beside-picture.md` has the account).

| File | Build | What it shows |
|---|---|---|
| `first-build-stability-row.json` | `8f03c61`: a second run started its search from the widths the first run had fitted | the one scenario of 638 whose status changed against `db0eff1`: `L2-stability-AP-011-b`, in which `--preset best` on its own output chose another page (tracks moved by 11% of the page, type scale by 0.063) and kept it on the third run. Development container, default fonts, sandbox on; 633 of 638 passed |
| (hosted run of pull request 6 at `6b8ef7e`, job `poster-replay (4, runner)`) | `6b8ef7e`: every search starts from the author's widths, but the last step was accepted on its own conditions | one scenario more than the four that fail by design, on the runner's fonts only: `L2-stability-AP-001-d`. A caption set beside a tall picture left a bare patch of its own; the page scored worse than its layout had been chosen with (bare patches inside panels 4.6 against 7.6), and on the second run `columns-2` won |

In the build that was kept every search for rows, columns and type starts from the inner widths the author
wrote, the inside is fitted again at the end, and nothing is kept there that makes the page worse by the score
its layout was chosen with. Its results are in `benchmark/results/`; all 25 stability scenarios pass on both
font sets.

Two things were measured on the 36 real-paper posters of the design-quality study and not built, or built and
dropped; the numbers are in `docs/research/design-quality-evaluation.md`, section 6.11: setting a panel's text
beside its figure (3 panels would gain), and searching the inner widths together with rows, columns and type
from the start (larger figures on some pages, emptier text panels and smaller type on others).
