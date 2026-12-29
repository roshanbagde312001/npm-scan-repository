// The dashboard page and its data. Used by "backend-flow start" and by app.use('/backend-flow', backendFlow()).
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { readProject, getFingerprint } = require('./project');

// In the npm package it is ui/. While developing it is in packages/documentation-ui.
const publishedUi = path.join(__dirname, '../ui');
const uiFolder = fs.existsSync(publishedUi) ? publishedUi : path.join(__dirname, '../../documentation-ui/dist');

const LOCAL_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const LOCAL_NAMES = ['localhost', '127.0.0.1', '[::1]'];

// Only a browser on this computer may see the code
function isLocal(req) {
  const name = (req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
  const forwarded = req.headers['x-forwarded-for'] || req.headers.forwarded; // sent on by another server
  return LOCAL_ADDRESSES.includes(req.socket.remoteAddress) && LOCAL_NAMES.includes(name) && !forwarded;
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function createDashboard() {
  const sendPage = express.static(uiFolder);
  let lastFingerprint = null;
  let lastGraph = null; // the last graph that worked
  let problem = null; // why some of the newest code could not be read
  let version = 0; // a new number each time something changes

  // Reads the project again, but only if a file changed
  function refresh() {
    try {
      const fingerprint = getFingerprint();
      if (fingerprint === lastFingerprint) return;
      lastFingerprint = fingerprint;
      version = Date.now();

      const { routes, graph, problems } = readProject();
      lastGraph = graph;
      problem = problems.join('\n') || null;
      if (problem) console.warn(problem);
      console.log('BackendFlow updated:', routes.length, 'routes');
    } catch (error) {
      problem = error.message;
      console.error('BackendFlow:', problem);
    }
  }

  return (req, res, next) => {
    if (!isLocal(req)) {
      sendJson(res, 403, { error: 'BackendFlow only opens on the computer that runs the server. Use http://localhost' });
      return;
    }
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET' || url.pathname !== '/graph') {
      sendPage(req, res, next);
      return;
    }

    // The page asks for this every 2 seconds
    refresh();
    if (!lastGraph) {
      sendJson(res, 500, { error: problem });
    } else if (Number(url.searchParams.get('version')) === version) {
      res.statusCode = 204; // the page already has this version
      res.end();
    } else {
      sendJson(res, 200, { ...lastGraph, problem, version });
    }
  };
}

module.exports = { createDashboard };
