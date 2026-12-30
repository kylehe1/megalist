# mega list

My anime tracker. The home screen is a planet made of dots, where every title is a bright dot on its category's continent. The list view is for adding and editing.

Built with Vite, React and plain CSS. The planet is a 2D canvas.

## Run it

```
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173.

## Test and build

```
npm test
npm run build
npm run preview   # serves the finished build
```

## Deploy

Import the repository in [Vercel](https://vercel.com/new) and press Deploy. Vercel detects Vite, so there is nothing to set up.

## Where things are

| Path | What it does |
| --- | --- |
| `src/App.jsx` | Switches views and connects everything |
| `src/useAnimeList.js` | Add, update, remove, undo |
| `src/list-logic.js` | Cleaning, searching, sorting and grouping |
| `src/storage.js` | The only file that touches localStorage |
| `src/planet/` | The planet and the search panel |
| `src/list/` | The add form, tables and backup buttons |
| `src/data/anime.json` | The 72 titles a new browser starts with |

## My data

The list is saved in the browser, so each browser and each address has its own copy, and clearing site data erases it. Use `Download backup` at the bottom of the list view now and then. `Restore backup` replaces the list with a file, on any device.

If the saved list can't be read, the site starts again from the 72 titles and keeps the unreadable copy in localStorage under `mega-list:broken`.
