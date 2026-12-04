# Relation ‘experiment\_condition’ already exists

## **Problem**

Backend won't start due to: `Relation ‘experiment_condition’ already exists`

## Solution(s)

Your Postgres database needs to be deleted and a new one created. If you are using the local Docker setup, run `docker compose -f singleContainerApp-docker-compose.yml down -v` from the repository root to delete the database volume, then start the containers again. If you still have an issue then check the database on datagrip and if you still see tables present, drop the public schema `tables` and the `object types` and `sequences` folders in public.

![](<../../.gitbook/assets/Screenshot 2021-09-25 at 11.24.15 AM.png>)

**OR**

Set `TYPEORM_SYNCHRONIZE` in `packages/backend/.env` to **true** while on the `dev` branch, then start the backend so the current base schema is created, and stop it. Now switch to your branch that has schema changes, set `TYPEORM_SYNCHRONIZE` back to **false**, and generate the migration from the backend package (the script reads the name from npm's `--name` config):

```bash
cd packages/backend
npm run migration:generate --name=DescriptiveMigrationName
```
