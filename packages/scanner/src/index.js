const fs = require("node:fs");
const path = require("node:path")

function findFiles(folder){
    const files= [];
    const SKIP_FOLDER = ["node_modules",'.git']
    const entries = fs.readdirSync(folder,{withFileTypes:true});

    for(const entry of entries){
        const fullpath = path.join(folder,entry.name);

        if(entry.isDirectory()){
            if(!SKIP_FOLDER.includes(entry.name)){
                files.push(...findFiles(fullpath));
            }
        }else if(path.extname(entry.name) === ".js"){
            files.push(fullpath)
        }
    }

    return files;
}

module.exports = {findFiles};