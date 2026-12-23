# 🎄 Christmas Office Bingo

A party bingo game for the office. One admin runs a room, players join from their phones, and there is no server or database to set up.

## Features
- 4×4 cards with random prompts and a Free Santa square
- Two modes: 3 in a row wins, or 1 Free Santa per row (full line wins)
- Admin sees every tick, asks for proof, accepts or rejects, locks cards and starts new rounds
- Saved in the browser: survives reloads and reopening a closed tab
- Installable PWA, light Christmas theme, CRED NeoPOP components

## How to play
1. Admin: **Create a room**, share the QR code or invite link, tap **Start game**.
2. Admin: **Draw first tile**. Players tick it if it is true about them (tap again to untick).
3. Admin: tap a player's ticked square to **Ask proof**, **Accept** or **Reject**.
4. Admin: **Next: lock & draw** locks that tile and draws another at random. **End round** shows results. **Start new round** deals new cards.

## How it works
Players connect directly to the admin's device over WebRTC, using the free public PeerJS service for introductions (and relay where needed).

- The admin must keep the app open with the screen on.
- Everyone needs internet. Some office networks block WebRTC; try mobile data.
- Private/incognito windows forget saved games when closed.
- On iPhone, the Home Screen app and Safari store data separately.
- This is a friendly party game: the admin's device is trusted, and anyone with the room code can join.

## Develop
Requires Node 18 or later.

    npm install
    npm run dev               # local development
    npm run build             # output in dist/
    node test/rules.mjs       # card rule tests

`test/e2e.py` is a browser test (Playwright and a local PeerJS server; see its header).

| File | What it holds |
| --- | --- |
| `src/game.js` | Prompts, card dealing, win rules |
| `src/net.js` | Room connections and saved sessions |
| `src/Host.jsx`, `src/Player.jsx` | Admin and player screens |
| `src/ui.jsx`, `src/style.css` | Components and theme |

## Deploy
- **GitHub Pages:** upload the contents of `dist/` to a repo and enable Pages.
- **Vercel:** import the repo, choose the Vite preset.

## License
[MIT](LICENSE) for this project's code. Third-party packages keep their own licenses, including [NeoPOP](https://github.com/CRED-CLUB/neopop-web) (Apache-2.0), PeerJS (MIT), Inter (OFL-1.1) and Mountains of Christmas (Apache-2.0). This project is not affiliated with or endorsed by CRED.
