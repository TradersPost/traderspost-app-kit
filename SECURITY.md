# Security

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use **Report a vulnerability** on the Security tab of this repository (private
vulnerability reporting), or write to support@traderspost.io. We will reply within a few business days.

Never send a real API token, a broker credential or an account number in a report.

## If you build on this kit

- **The packages keep no token.** Your app makes the SDK client and gives it to them. Every script of a page can use what is in the page, so load
  none from elsewhere, or keep the token on a server of your own.
- **The packages send no orders.** Your app does. Show a preview, ask, and send it once.
- **The mock is for your own computer.** It has a token that everybody knows and listens on `127.0.0.1`. Do not put it online.
