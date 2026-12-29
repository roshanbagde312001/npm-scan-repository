// Decides what a function call means for the flow
const { builtinModules } = require('node:module');
const { resolve, originOf, childrenOf, propertyName, isFunction, isMember, isCall } = require('@backend-flow/code-reader');

const SENDS_RESPONSE = ['json', 'jsonp', 'send', 'end', 'render', 'redirect', 'sendFile', 'sendStatus', 'download'];
const DATABASES = /^(pg|pg-promise|mongoose|mongodb|mysql2?|sequelize|knex|typeorm|ioredis|redis|sqlite3|better-sqlite3|drizzle-orm|@prisma\/client|postgres)(\/|$)/;
const WEB_CLIENTS = /^(axios|got|node-fetch|undici|superagent|request|ky)$/;
// Used on something a database gave back, like user.save()
const RECORD_METHODS = ['save', 'remove', 'deleteOne', 'updateOne', 'populate', 'destroy', 'update', 'reload', 'query', 'execute', 'commit', 'rollback', 'release'];

function rootOf(node) {
  let current = node;
  while (isMember(current) || isCall(current)) current = isMember(current) ? current.object : current.callee;
  return current;
}

function roleOfFile(file) {
  const name = file.toLowerCase();
  if (/repositor|[/.]dao/.test(name)) return 'repository';
  if (/service/.test(name)) return 'service';
  if (/controller/.test(name)) return 'controller';
  if (/middleware/.test(name)) return 'middleware';
  return 'helper';
}

function classifyCall(call, context) {
  const { callee } = call;
  const root = rootOf(callee);
  const role = root.type === 'Identifier' ? context.roles.get(root.name) : undefined;

  if (role === 'next' && callee === root) return { kind: 'next' };
  const givesNext = call.arguments.some((item) => context.roles.get(item.name) === 'next');
  if (role === 'res') {
    return isMember(callee) && SENDS_RESPONSE.includes(propertyName(callee)) ? { kind: 'response' } : null;
  }
  if (role) return null;

  const value = resolve(callee, context);
  if (isFunction(value?.node)) return { kind: 'project', value };

  const givesResponse = call.arguments.some((item) => context.roles.get(item.name) === 'res');
  const origin = originOf(callee, context);
  if (origin) {
    const { name, throughResult } = origin;
    const isDatabase = DATABASES.test(name);
    if (throughResult && !(isDatabase && isMember(callee) && RECORD_METHODS.includes(propertyName(callee)))) return null;
    if (isDatabase) return { kind: 'package', type: 'database', name, givesResponse, givesNext };
    if (WEB_CLIENTS.test(name)) return { kind: 'package', type: 'external', name, givesResponse, givesNext };
    if (builtinModules.includes(name.replace('node:', ''))) return null;
    return { kind: 'package', type: 'library', name, givesResponse, givesNext };
  }
  if (callee.type === 'Identifier' && callee.name === 'fetch' && !value) return { kind: 'package', type: 'external', name: 'fetch', givesResponse };
  if (givesResponse || givesNext) return { kind: 'package', type: 'library', name: null, givesResponse, givesNext };
  return null;
}

// Does this piece of code contain a call worth drawing?
function hasSteps(node, context) {
  if (!node) return false;
  if (isCall(node) && classifyCall(node, context)) return true;
  return childrenOf(node).some((child) => hasSteps(child, context));
}

module.exports = { classifyCall, hasSteps, roleOfFile, rootOf };
