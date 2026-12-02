# Error: Cannot find module 'upgrade\_types' (or a type from 'upgrade\_types' does not exist)

## Problem

```
Error: Cannot find module 'upgrade_types'
```

...or if import of a type from `upgrade_types` cannot be resolved

## Solution

This build error may occur in several different places, especially if switching branches or pulling latest from current branch.\
\
`upgrade_types` is the [`packages/types`](https://github.com/CarnegieLearningWeb/UpGrade/tree/dev/packages/types) Yarn workspace package, which contains shared enums and interfaces used by the backend and frontend. Its entry point is `src/index.ts`, so it doesn't need to be built or copied anywhere for local development, but your installed workspace links can get out of sync.

1. From the repository root, run `yarn` to reinstall and relink the workspace packages.
2. Restart your editor's TypeScript server (or the editor itself).
3. If you're using the local Docker setup, rebuild the image so it picks up the current `packages/types`:

```bash
docker compose -f singleContainerApp-docker-compose.yml up -d --build
```
