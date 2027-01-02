# Contributing

Fixes and clearer code are welcome. For something new, open an issue first: a block belongs here when several apps would need the same one.

```bash
npm ci
npm run check       # lint, types, unit tests, and an install of the packed packages
npx playwright install chromium
npm run test:e2e    # the chart and the sign-in in a browser
```

- [AGENTS.md](AGENTS.md) has the rules the code keeps to. They are for people too.
- Run `npm run changeset` when you change a package. It asks what kind of change it is and puts that in the changelog.
- A problem in the SDK goes to [traderspost-typescript-sdk](https://github.com/TradersPost/traderspost-typescript-sdk/issues).
- A security problem: see [SECURITY.md](SECURITY.md), not an issue.

## Releases

For the TradersPost team. Nobody publishes from their own computer, except the very first version of a new package, which npm needs before it
can trust this repository.

1. `npx changeset version` puts the waiting changes in the versions and the changelogs. Merge that as a pull request.
   Change the links in `packages/create-app/template/package.json` to the new versions and the new release too, and the release in the commands with `npx` in the READMEs (npx keeps what it once got from an address, so `latest` would give an old one): a test fails until they are right.
2. Run the **Publish** workflow from the Actions tab. It publishes each package whose version is not on npm yet.

Until the packages are on npm, each release on GitHub has the file of every package, and those of `create-app` and `mock` a second time as `create-app.tgz` and `mock.tgz`, which
the command in the README asks for.
