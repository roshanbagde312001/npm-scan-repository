const fs = require("node:fs");
const path = require("node:path")

function findFiles(folder){
    const files= [];
    const SKIP_FOLDER = ["node_modules",'.git','dist','build','coverage','test','tests','__tests__']
    const entries = fs.readdirSync(folder,{withFileTypes:true});

    for(const entry of entries){
        const fullpath = path.join(folder,entry.name);

        if(entry.isDirectory()){
            if(!SKIP_FOLDER.includes(entry.name)){
                files.push(...findFiles(fullpath));
            }
        }else if(/\.(test|spec)\.[cm]?js$/.test(entry.name)){
            continue; // a test, not part of the app
        }else if([".js",".cjs",".mjs"].includes(path.extname(entry.name))){
            files.push(fullpath)
        }
    }

    return files;
}

module.exports = {findFiles};