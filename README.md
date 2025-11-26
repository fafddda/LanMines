<h1 align="center">LanMines</h1>

⚠️ Warning：The project is still under development and not yet completed

---

LanMines，A minesweeper game, supporting multiplayer.

This project uses [Pixijs v7.4.3](https://pixijs.com) to improve performance. Therefore, it supports large maps. You can change the [config.json](src/config.json).

- height, width: The length and width of the map. Scope: $(0, 1000]$.
- Density: Density of mines. Score: $[0.10, 0.25]$.

The server will run on port 80.

TODO List:

- [ ] Better custom ports.
- [ ] For Mines and Flag, add detailed information (player name).
- [ ] Refactoring the login system.
- [ ] Game ending logic.