# BackendFlow

See your Express backend as flowcharts, on the same port as your server. BackendFlow reads your code and draws every route: middleware, controllers, conditions, database calls and responses.

![The flowchart of one route, with its middleware, a condition and its responses](https://raw.githubusercontent.com/roshanbagde312001/npm-scan-repository/main/docs/images/flow.png)

- **A flowchart for every route**, with each `if`, `try/catch` and possible response
- **An architecture map** of endpoints, middleware, controllers, services and data
- **Updates by itself** about 2 seconds after you save a file
- **Private**: your code is only read. It is never run, changed or uploaded

## Quick start

1. Install it in your Express project:

   ```bash
   npm install backend-flow
   ```

2. Add two lines to your server file, before your other `app.use` lines:

   ```js
   const express = require('express');
   const backendFlow = require('backend-flow');

   const app = express();
   app.use('/backend-flow', backendFlow());

   // your middleware and routes
   app.listen(3000);
   ```

3. Start your server from the main folder of your project, then open http://localhost:3000/backend-flow (use your own port).

With `import`, write `import backendFlow from 'backend-flow'`.

The page shows new code even if the server did not restart. To make your API itself use the new code, run it with `node --watch` or `nodemon`.

## The architecture map

![Endpoints connected to their middleware, controllers, services and data](https://raw.githubusercontent.com/roshanbagde312001/npm-scan-repository/main/docs/images/map.png)

Click an endpoint in the sidebar to open its flowchart.

## Who can see the page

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

## Problems and ideas

Open an issue on [GitHub](https://github.com/roshanbagde312001/npm-scan-repository/issues).

## License

[MIT](https://github.com/roshanbagde312001/npm-scan-repository/blob/main/LICENSE). The licenses of the packages inside the dashboard are in `THIRD_PARTY_LICENSES.md`.
