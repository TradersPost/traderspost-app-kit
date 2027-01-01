/** What a scope means for the person. */
const SAYS: Record<string, string> = {
    'read:account': 'See the profile',
    'read:trading': 'See accounts, orders and positions',
    'read:market': 'See prices',
    'read:analytics': 'See results',
    'write:config': 'Change connections, strategies and subscriptions',
    'stream:market': 'Follow live prices',
    'stream:trading': 'Follow orders and positions live',
    'stream:events': 'Follow signals, trades and results live',
    'write:trading:paper': 'Trade in paper accounts',
    'write:trading:live': 'Trade in live accounts',
}

const STYLE = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;color:#eef4fb;font:16px/1.5 system-ui,sans-serif;background:radial-gradient(900px 600px at 50% -10%,rgba(24,122,240,.38),rgba(66,60,214,.14) 55%,transparent) #070b12}
main{width:100%;max-width:400px;padding:28px;border:1px solid rgba(140,176,216,.16);border-radius:22px;background:#111b2a;box-shadow:0 24px 70px rgba(0,0,0,.55)}
.mark{display:grid;place-items:center;width:52px;height:52px;border-radius:15px;background:linear-gradient(135deg,#0a78d6,#3a4fd8);box-shadow:0 8px 26px rgba(24,110,230,.45)}
h1{margin:18px 0 4px;font-size:25px;line-height:1.2;letter-spacing:-.02em}
p{margin:0;color:#93a5ba;font-size:14px}
ul{margin:20px 0;padding:6px 14px;list-style:none;border:1px solid rgba(140,176,216,.14);border-radius:14px;background:#0a111c}
li{display:flex;align-items:center;gap:11px;padding:8px 0;font-size:14px}
li+li{border-top:1px solid rgba(140,176,216,.1)}
li::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:#35d39a}
li.live::before{background:#ffbd59}
nav{display:grid;gap:9px}
a{display:block;padding:12px;border-radius:12px;text-align:center;font-weight:650;color:#fff;text-decoration:none;border:1px solid rgba(140,176,216,.16)}
a:hover{border-color:rgba(140,190,245,.5)}
a:focus-visible{outline:3px solid #34c3ff;outline-offset:2px}
.allow{border-color:transparent;background:linear-gradient(135deg,#0a78d6,#3a4fd8)}`

/** Asks like the page of TradersPost does, and says that it is not that. */
export function signInPage({
    scopes,
    allow,
    refuse,
}: {
    scopes: string[]
    allow: string
    refuse: string
}): string {
    const items = scopes.map(
        scope =>
            `<li${scope.endsWith(':live') ? ' class="live"' : ''} title="${scope}">${SAYS[scope] ?? scope}</li>`,
    )

    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mock sign-in</title>
<style>${STYLE}</style></head>
<body><main>
<div class="mark" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg></div>
<h1>Mock sign-in</h1>
<p>A mock on this computer, not TradersPost. The accounts are invented, and there is no password.</p>
<ul aria-label="The app asks for">${items.join('')}</ul>
<nav><a class="allow" href="${allow}">Allow</a><a href="${refuse}">Refuse</a></nav>
</main></body></html>`
}
