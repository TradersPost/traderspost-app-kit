---
"@traderspost/engine": minor
---

An exit that is given together with an entry is for that entry, also while another position is still open. Before, it went away with the old position when the new one had the same id, when the exit had no `entry`, or when `close` and `enter` came at once, and the new position had no stop.

- An exit that got out of what was open stays for an entry that was waiting when it was given. It does not take a part again from what is left.
- A trailing stop starts anew for the new position.
- Results of strategies with an id for each entry do not change. Others can, so run them again.
