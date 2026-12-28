const { findFiles } = require('@backend-flow/scanner');
const { findRoutes, findMounts } = require('@backend-flow/route-discovery');
const path = require('node:path');

function scan() {
  const files = findFiles(process.cwd());
  const mounts = files.flatMap(findMounts);
  const routes = [];

  for(const file of files){
    const mount = mounts.find((item)=> item.target === file);
    const prefix = mount ? mount.prefix : '';

    for(const route of findRoutes(file)){
      route.path = path.posix.join(prefix,route.path);
      routes.push(route)
    }
  }

  console.log('Found', files.length, 'files');
  console.log('Found', routes.length, 'routes');
  console.log(routes);

}








module.exports = { scan };