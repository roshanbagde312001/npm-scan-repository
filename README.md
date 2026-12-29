# BackendFlow

See your Express backend as a picture. BackendFlow reads your code and shows every route as a flowchart: middleware, controllers, conditions, database calls and responses.

Everything stays on your computer. Your code is only read. It is never run, changed or uploaded.

## Use it in your server

```bash
npm install backend-flow
```

Add two lines to your Express app, before your other `app.use` lines:

```js
const express = require('express');
const backendFlow = require('backend-flow');

const app = express();
app.use('/backend-flow', backendFlow());
```

Start your server as usual and open `/backend-flow` on the same port, for example http://localhost:3000/backend-flow.

With `import`, write `import backendFlow from 'backend-flow'`.

The page updates by itself about 2 seconds after you save a file, even if the server did not restart. To make your API itself use the new code, run it with `node --watch` or `nodemon`.

Start the server from the main folder of your project, because BackendFlow reads the folder the server was started in.

### Who can see it

The page shows your code, so:

- it is off when `NODE_ENV` is `production`
- it only answers a browser on the same computer, at `localhost`

## Use it without changing your code

In the main folder of your project:

```bash
npx backend-flow start
```

Then open http://localhost:4000.

## Commands

| Command | What it does |
|---|---|
| `backend-flow start` | Opens the dashboard on its own port |
| `backend-flow scan` | Saves the result in `graph.json` |
| `backend-flow init` | Creates `backend-flow.config.js` |
| `backend-flow --version` | Shows the version |

`graph.json` contains pieces of your code, so add it to `.gitignore`.

## Change the port of `backend-flow start`

Run `npx backend-flow init`, then edit `backend-flow.config.js`:

```js
module.exports = {
  dashboard: { port: 4001 },
};
```

## What it can read

- Express apps written in JavaScript (`.js`, `.cjs`, `.mjs`), with `require` or `import`
- Nested routers, shared middleware, `if`, `switch`, loops, `try/catch` and promises

## Limits

- TypeScript, NestJS and Fastify are not supported yet.
- Values known only while the app is running are shown as unknown.
- Files that are not valid JavaScript are skipped with a warning.

## Requirements

Node.js 22.18 or newer in version 22, or 24.11 and newer.
