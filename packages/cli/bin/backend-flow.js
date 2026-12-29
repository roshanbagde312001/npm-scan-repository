#!/usr/bin/env node
'use strict';
const pkg = require('../package.json');
const { init } = require('../src/init');
const { scan } = require('../src/scan');     // ← new line
const { start } = require('../src/start');

const commands = {
  '--version': () => console.log(pkg.version),
  init,
  scan,                                      // ← changed line
  start,
};


const name = process.argv[2];

if (!Object.hasOwn(commands, name)) {
  console.error('Usage: backend-flow <init|scan|start>');
  process.exitCode = 1;
} else {
  commands[name]();
}