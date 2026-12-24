# Privacy

Academic Poster is an Antigravity plugin made of instructions and local scripts. It has no server and no
account.

## What the plugin does with your files

- **The scripts run on your computer.** They read the files you point them at (a paper, a draft, a results
  folder, a poster) and write the poster and its reports next to them.
- **The scripts make no network requests of their own.** The browser they drive for rendering is set to
  refuse every web request, so a poster cannot load fonts, scripts or images from the internet while it is
  checked. Once you open a poster in your own browser, that browser's settings apply.
- **The plugin collects no data.** No analytics, no telemetry, no usage logs.
- **Working files hold your material.** `claims.json` quotes the source word for word, the `tables/` folder
  holds the paper's tables as text, and the reports, drafts and galleries show the poster's content. They stay
  where they were written until you delete them. Send only the files you mean to send.
- **An anonymous poster is checked only as far as text goes.** When asked, a check searches the poster and its
  PDF for the names you give. It does not read pictures, and it does not look at the working files above.
- **Saved settings stay on your computer.** If you ask it to remember your colour, board size, logo or
  reference poster, they are saved in one file:
  - `~/.config/academic-poster/style.json` (macOS and Linux);
  - `%APPDATA%\academic-poster\style.json` (Windows).

  Delete that file to remove them.

## What the agent does with your material

The plugin runs inside Antigravity. Whatever you share with the agent, or the agent reads to build the
poster, is processed by Antigravity and its model provider under their terms, as in any other Antigravity
session. The plugin does not change that.

The skill's instructions tell the agent to treat your material as unpublished: not to search the web with
its content, not to upload, commit or push it unless you ask, to keep copies inside the work folder, and to
tell you which files it left on disk. These are instructions to the agent. The plugin cannot enforce them.

Posters often contain unpublished work. Share only what you are allowed to share with your agent and model
provider.

## Contact

Open an issue at https://github.com/dekunsun/academic-poster-antigravity/issues.
