# Navs portfolio

Rogel Navarro's portfolio: a small 3D Tigaon that visitors explore by tricycle, with a normal page of projects below it. Built with React, Vite and three.js.

```
npm install
npm run dev
```

## Change a project

Edit `src/data/projects.js`. The text, colours and images there are used on the page, on the buttons and on the signs in the 3D town. Put new images in `src/assets/work` (WebP, about 1280 px wide).

## Add a new stop to the town

1. Add the project to `src/data/projects.js` with a new `id`.
2. In `src/world/createTown.js`, add the same `id` to `STOPS` with a position on the road (`t`) and a place for its sign.
3. Draw its building in a `build...` function, next to the others.

## Pasada, the game

The rules (time, fares, tips, coins, boost) are in `playGame` in `src/world/createTown.js`. The game's screen is `src/Components/Pasada.jsx`, and its sounds are in `sounds.js`.

## Pasada's ranking

Scores stay on each player's device until Supabase is connected:

1. In Supabase, open **SQL Editor**, paste `supabase/pasada_scores.sql` and run it once.
2. Copy the project URL and the **publishable** key into `src/data/ranking.js`. Never use a secret or service_role key there.

To remove a score, delete its row in Supabase under **Table Editor > pasada_scores**.

Pushing to `main` builds and publishes the site.
