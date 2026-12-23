# Sept Lettres Magiques

A French daily word-wheel game inspired by the Guardian's Wordwheel. Find as many words as possible using the center letter and the surrounding tiles. A new puzzle is generated each day, and one nine-letter super word uses every tile.

## Development

Requires Node.js 22.12+ and [Bun](https://bun.sh).

```sh
bun install
bun run dev
```

## Checks

```sh
bun run lint
bun run test
bun run build
```

## Deployment

The project is configured for Vercel with the `vercel` nitro preset in `vite.config.ts`.
