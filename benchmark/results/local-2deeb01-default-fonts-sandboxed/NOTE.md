This run was made in the development container by the unprivileged user `nobody` (so that Chromium's sandbox
could start) from a checkout of commit `2deeb01`. That user could not read the repository's git data, so
`commit_sha` is `null` in every row and `run.json` has no commit. The plugin's content is identified by
`plugin_tree_sha256` in each row, which is the same value as in the rows of the hosted runs at `2deeb01`
(`../hosted-2deeb01-runner-fonts/`). Nothing in the rows was edited.
