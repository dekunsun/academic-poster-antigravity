# Academic Poster

Editable, print-ready research posters from a paper, a draft, or just your results. Numerical findings are
traced to your source files, and missing or inconsistent evidence is flagged.

Type `/academic-poster` and describe what you have: a paper PDF, a LaTeX or Overleaf folder, an abstract, or
a research workspace. The skill:
- asks for the board size and your colour;
- builds three drafts;
- renders the one you pick to an exact-size PDF;
- traces the numbers on it to their sources and reports what could not be checked.

It also takes figures from the work itself with their provenance recorded, reads a PDF's tables into rows and
cells so a number can be pinned to its column (most table files come out marked unchecked, and are refused as a source until compared with the page),
keeps the panels in the order you wrote them, refuses a poster that still holds template text or an empty
panel, and on request (`--anonymous`) searches the poster's text and PDF for names and other identifying text.
The poster stays editable in any browser. Passing the checks does not make a poster good: look at the preview.

Instructions are in `skills/academic-poster/SKILL.md` and the scripts are in
`skills/academic-poster/scripts/`.

- **Requirements:** Node 18 or later; Playwright (pre-installed in Node's global module folder on cloud workspaces, or installed for yourself with `npm install --prefix ~/.academic-poster playwright-core`, driving its own Chromium or a Chrome, Chromium or Edge already installed) for rendering,
  PDF export and layout checks;
  Poppler for PDF inputs (text, tables, figure crops) and for searching the exported PDF's text. No
  extra accounts or API keys. Numbers drawn inside raster images are not read automatically: check figures against their captions by eye.
- **Privacy:** no developer-operated service and no telemetry. Rendering blocks web requests. Whatever you
  share in a session is still processed by Antigravity and its model provider.

Source, documentation and examples: https://github.com/dekunsun/academic-poster-antigravity

An independent, open-source project by Dekun Sun. MIT licence.
