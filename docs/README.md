# UnFFI documentation

Run these commands from the repository root.

```sh
mise install
mise run docs
```

Edit the guides in `docs/content/docs`. The development and production builds generate
the home page catalog from the built platform schemas. To refresh it after a binding
change, restart `mise run docs`. The generator reads schema metadata without opening
native libraries.

Run `mise run docs:build` to export the site and search index to `docs/out`.
Use `mise exec -- bun run --cwd docs types:check` to check the site and
`mise exec -- bun run --cwd docs start` to preview the export.
