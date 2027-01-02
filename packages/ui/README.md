# @traderspost/ui

The general components of an app: cards, tabs, a sidebar, menus, dialogs, fields, tables and about fifty more. They are those of
[shadcn/ui](https://ui.shadcn.com), ready to use and in the colors of TradersPost. Part of the
[TradersPost App Kit](https://github.com/TradersPost/traderspost-app-kit).

What is for trading, such as an order form or a table of positions, is in
[`@traderspost/react`](https://github.com/TradersPost/traderspost-app-kit/tree/main/packages/react), which is built on these.

```bash
npm install @traderspost/ui react react-dom
```

It is not on npm yet. Until then take its file from the [newest release](https://github.com/TradersPost/traderspost-app-kit/releases/latest), whose text has
the whole command.

```tsx
import { Button } from '@traderspost/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@traderspost/ui/card'
import '@traderspost/ui/theme.css'
import '@traderspost/ui/styles.css'

const Notes = () => (
    <Card>
        <CardHeader>
            <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent>
            <Button>Write one</Button>
        </CardContent>
    </Card>
)
```

**With `@traderspost/react`, import `@traderspost/react/styles.css` in place of `@traderspost/ui/styles.css`.** It has the looks of both.

## What is in it

Each component has a file of its own, and the name of that file is the end of the import. An app only gets those it uses.

| For           | Components                                                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| The page      | `card`, `tabs`, `sidebar`, `separator`, `resizable`, `scroll-area`, `aspect-ratio`, `breadcrumb`, `navigation-menu`, `menubar`, `pagination` |
| What opens    | `dialog`, `alert-dialog`, `sheet`, `drawer`, `popover`, `hover-card`, `tooltip`, `dropdown-menu`, `context-menu`, `accordion`, `collapsible` |
| Forms         | `button`, `button-group`, `field`, `label`, `input`, `input-group`, `input-otp`, `textarea`, `checkbox`, `radio-group`, `switch`, `slider`   |
| Choices       | `select`, `native-select`, `combobox`, `command`, `toggle`, `toggle-group`, `calendar`, `questionnaire`                                      |
| What is shown | `table`, `item`, `badge`, `avatar`, `kbd`, `alert`, `toast`, `empty`, `progress`, `skeleton`, `spinner`, `carousel`, `marker`                |
| A chat        | `message`, `message-scroller`, `bubble`, `attachment`, `trace`                                                                               |
| Besides       | `direction` for a page from right to left, and the hook `useIsMobile` in `@traderspost/ui/use-mobile`                                        |

How to use each is in the [documentation of shadcn/ui](https://ui.shadcn.com/docs/components), for Base UI. Only the import is another one. Its `chart` and `code-block` are
not here, as each needs a large package: use `@traderspost/chart` for prices.

## Colors

`theme.css` has the colors as variables with the names of shadcn/ui, and a few for trading. An app is dark. It is light with `data-theme="light"` on `<html>`,
which `Theme` of `@traderspost/react` sets. Set one again after the import to have your own:

```css
:root {
    --primary: #6d28d9;
}
```

| Variable                                                    | What it is for                                                                                                                           |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `--background`, `--foreground`                              | The page and its words                                                                                                                   |
| `--card`, `--popover`, `--muted`, `--accent`, `--secondary` | What is on the page. Each but `--muted` has words in `--…-foreground`                                                                    |
| `--muted-foreground`                                        | Words that are less important                                                                                                            |
| `--primary`, `--primary-foreground`                         | The one thing to do                                                                                                                      |
| `--destructive`                                             | What deletes, and what is wrong                                                                                                          |
| `--border`, `--input`, `--ring`, `--radius`                 | Lines, the frame of a field, what has the focus, and how round it is                                                                     |
| `--sidebar…`, `--chart-1` to `--chart-5`                    | The sidebar, and colors to tell things apart                                                                                             |
| `--up`, `--down`                                            | A profit and a loss                                                                                                                      |
| `--buy`, `--sell`                                           | The same behind white words, as on a button                                                                                              |
| `--wait`, `--wait-text`                                     | What needs attention, and words of that color                                                                                            |
| `--link`, `--edge`                                          | A word to click, and the frame of a field under the pointer                                                                              |
| `--surface`                                                 | Set it on a box of your own that has a color, if there is a table in it: cells that stay while others scroll have it as their background |

## With Tailwind, or without

The looks are ready in the CSS file: your app needs no Tailwind. They are in the CSS layer `components`, and their classes start with `tp:`, so that your own rules and the
utilities of your Tailwind win, and the two never mix.

```tsx
;<Card className="my-card" />
```

## More of shadcn/ui

Blocks and components of others can be added with its command line, as in any app. They get their own copy of the components they need in your `src`, which has the
same colors if your `components.json` has `"cssVariables": true` and you leave the variables it adds to your CSS out.

## Made from shadcn/ui

The files in `src` are as the command line of shadcn/ui writes them, with its style `base-nova`. Only the imports are changed. See [NOTICE](NOTICE).

## License

[Apache 2.0](LICENSE), and [MIT](NOTICE) for what is from shadcn/ui
