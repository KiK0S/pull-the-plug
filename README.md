🤖

# PULL THE PLUG

Everyone has a rule. Except the glitches. A browser arcade deduction game: infer hidden roles from votes and contain as many systems as possible in 120 seconds.

## Run locally

Use Node.js 24 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The application uses no backend, remote fonts, analytics, or runtime API calls. After its assets load, gameplay runs locally. Refreshing offline is not supported by a service worker.

## Development

```sh
npm test
npm run build
npm run preview
npm run generate             # request 50 puzzles per bucket
npm run generate -- 150      # increase requested bucket sizes
npm run simulate             # solver versus 10 random runs per puzzle
npm run simulate -- 100
npm run inspect -- tutorial
npm run inspect -- p-5-500001
npm run inspect -- 500001 5 AC # seed, difficulty, disconnection sequence
```

In the development server only, append `?scenario=<catalog-id>` to launch a particular catalog puzzle. Production ignores this parameter.

The inspector is development-only terminal tooling. It prints candidate worlds, possible roles, safe moves, actual assignments, metrics, and outcomes for every available disconnection. Generation replaces the catalog and its report; review both before committing. Limited easy-puzzle diversity means a bucket can contain fewer than the requested count.

## Rules

The Rules popup opens on page load with the role legend, followed by an optional briefing. Finishing the briefing from the landing page launches three untimed tutorial boards: NARCISSUS + GLITCH, two HUNTERs + GLITCH, then RIGHTY + NARCISSUS + GLITCH. Mistakes can be retried, and Skip tutorial starts the selected mode immediately. Tutorial boards do not award points, achievements or personal bests.

Agents sit in fixed clockwise identifier order. Directions are from each agent’s point of view, facing the center: LEFTY votes clockwise; RIGHTY votes counterclockwise. Offline agents are skipped. Every connected agent votes simultaneously; self-votes are legal. Roles remain fixed for a level.

LEFTY and RIGHTY follow positional neighbors. NARCISSUS votes for itself. HUNTER targets any surviving glitch; TRAITOR targets any non-glitch, including itself. SWITCH votes left on odd turns and right on even turns. STUBBORN repeats its previous target while that target survives, otherwise choosing any survivor. GLITCH has no behavioral constraint.

Only the player disconnects agents. Disconnecting all glitches wins a level. Disconnecting the last legitimate agent ends the session. A glitch earns 100 points, a legitimate casualty costs 150, completing a level earns 100, and perfect containment adds 200. Personal bests for standard and exploited sessions are separate.

## Engine and validation

`src/engine/game.ts` contains pure rules, seeded observations, public state, transitions, scoring, and exhaustive candidate-world inference. The solver receives only public role counts, stable positions, observations, and revealed roles. It never uses the scenario seed or glitch policy. Constraints return permitted target sets; historical votes use their historical surviving arrangement.

`src/engine/validator.ts` explores every provably safe choice. Accepted puzzles guarantee a perfect-containment path under their generated transitions, and every available safe branch can finish without guessing. This is **not** a guarantee against all legal future glitch behavior. Incorrect choices may create states with no provably safe move.

The offline generator rotates canonical signatures to filter equivalent initial role/vote arrangements. Catalog entries reproduce deterministic future votes from the seed and ordered disconnection history. Hidden data is distinct from public observations, but is inspectable in this client-only casual game. The fictional registry provides no real infrastructure authentication or security.

Difficulty uses agent and glitch counts, initial ambiguity, sequential discovery, and historical information gain. Metadata records world counts, safe moves, forced decisions, perfect paths, depth, role overlap, entropy, reading complexity, random-perfect probability, and states in which history is essential to identify any safe move. Buckets six and seven require at least one such state. Weights in `DIFFICULTY_WEIGHTS` are configurable. These are proxies, not measurements of human effort. Dependency-based roles are not included.

## Deployment

The GitHub Actions workflow runs tests, simulations, and a production build on pull requests and pushes. Successful pushes to `main` deploy the `dist` artifact to GitHub Pages using OIDC. In repository Settings → Pages, select **GitHub Actions** as the source. Relative asset paths support project Pages hosting.

## Balancing

Start with timed playtests: measure first-move time, first-level completion, casualties, and the level reached before timeout. Aim for comprehension within ten seconds and tutorial completion within ten more. Watch whether players understand the direction examples and consult history. Adjust bucket filters and role introduction before adding agents. Compare perfect-containment rates across seeds, retire confusing puzzles, regenerate the catalog, and rerun tests and simulations.

Persisted local data consists of recent puzzle IDs, achievements, and personal bests. After exhausting a difficulty bucket, the session draws unseen hard puzzles before reusing a bucket. There are 12 canonical introductory puzzles; later buckets contain 50 each by default. There is no shared leaderboard or competitive score verification.


### Session modes

Use the header selector before starting a run. Arcade lasts 120 seconds; Infinite has no deadline. End Run saves an untimed session and allows switching modes. Both end if a system loses its last non-glitch.

Daily selects five scenarios, one from each difficulty bucket 1–5, using the UTC date and sorted catalog IDs. Every player on the same catalog version receives the same boards, independently of local play history. The date is fixed when the run starts. Only the first attempt on that browser counts; subsequent attempts are practice. Completed first attempts rank by score, then elapsed seconds, with normal and exploited records separated. There is no shared leaderboard; clearing browser storage resets local attempt tracking. Catalog changes may change Daily puzzles, so keep the catalog stable during a daily challenge.
