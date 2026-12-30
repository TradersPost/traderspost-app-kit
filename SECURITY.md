# Security

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use **Report a vulnerability** on the Security tab of this repository (private
vulnerability reporting), or write to support@traderspost.io. We will reply within a few business days.

Never send a real API token, a broker credential or an account number in a report.

## If you build on this kit

- **Every script of a page can use its sign-in.** `@traderspost/sign-in` keeps the tokens in the `sessionStorage` of the open tab, and nothing else
  in the kit keeps one. Load no scripts from elsewhere, or keep the tokens on a server of your own.
- **Only `@traderspost/orders` sends orders,** each after a preview and a yes of the person, and once. If your app sends one by itself, do the same.
- **The mock is for your own computer.** It has a token that everybody knows and listens on `127.0.0.1`. Do not put it online.
