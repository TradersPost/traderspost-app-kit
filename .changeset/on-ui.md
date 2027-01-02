---
"@traderspost/react": minor
"@traderspost/react-native": patch
---

Built on the general components of `@traderspost/ui`, which are those of shadcn/ui. They come with this package, and its `styles.css` has the looks of both. Names and props of
the components are the same, but for these:

- **The theme moved:** import `@traderspost/ui/theme.css` in place of `@traderspost/react/theme.css`. Add `@traderspost/ui` to your app when your install does not give it to you
- **The colors have the names of shadcn/ui:** `--primary` and `--link` for `--tp-button` and `--tp-accent`, `--background` for `--tp-page`, `--card` for `--tp-raised`, `--up` for `--tp-up`.
  The README of `@traderspost/ui` has all. You can still read the old names, but to change a color set the new one. `--tp-behind` is gone: set `--surface` on a box with a color
- **The theme has no look for plain buttons, fields, links and headings any more:** use the components. The size of 14px is on `<body>`, and no longer on `<html>`, so that `1rem` is what the browser has
- **`Dialog` is no `<dialog>`:** look for `[role=dialog]`. The page behind it is hidden from a screen reader, and so from `getByRole` of a test without `includeHidden`. It takes the props of a `<div>`, and its title is a `DialogTitle` of `@traderspost/ui/dialog`
- **`Check` is no `<input>`:** it has the role `checkbox` and `aria-checked`. Its `onChange` gets `{ target: { checked } }`, as before
- **The `className` of `SelectField`** is that of what is around it
- **Classes that are gone:** `tp-dialog`, `tp-wide`, `tp-select`, `tp-check`, `tp-actions`, `tp-link`, `tp-main`, `tp-danger`, `tp-hint`, `tp-side`, `tp-mode` and those in the account menu and the review
- `Theme` also sets the class `dark` on `<html>`, for components of shadcn/ui that an app adds itself
