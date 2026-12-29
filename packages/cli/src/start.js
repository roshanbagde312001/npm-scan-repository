const express = require('express')

const fs = require("node:fs");
const path = require("node:path");
const { readProject, getFingerprint } = require('./project');

// The folder with the finished dashboard page
const uiPackage = require.resolve('@backend-flow/documentation-ui/package.json');
const uiFolder = path.join(path.dirname(uiPackage), 'dist');

let lastFingerprint = null;
let lastGraph = null;   // the last graph that worked
let problem = null;     // why the newest code could not be read
let version = 0;        // a new number each time something changes

// Reads the project again, but only if a file changed
function refresh(){
    const fingerprint = getFingerprint();
    if(fingerprint === lastFingerprint) return;
    lastFingerprint = fingerprint;
    version = Date.now();

    try{
        const { routes, graph, problems } = readProject();
        lastGraph = graph;
        problem = problems.join('\n') || null;
        if(problem) console.warn(problem);
        console.log('Graph updated:', routes.length, 'routes');
    }catch(error){
        problem = error.message;
        console.error(problem);
    }
}

// Uses dashboard.port from backend-flow.config.js, or 4000
function getPort(){
    const file = path.resolve('backend-flow.config.js');
    if(!fs.existsSync(file)) return 4000;
    return require(file).dashboard?.port ?? 4000;
}

function start(){
    const app = express();

    app.use(express.static(uiFolder));

    // The page asks for this every 2 seconds
    app.get("/graph",(req,res)=>{
        refresh();

        if(!lastGraph){
            res.status(500).json({error:problem});
            return;
        }
        // The page already has this version, so send nothing
        if(Number(req.query.version) === version){
            res.status(204).end();
            return;
        }
        res.json({...lastGraph,problem,version});
    })

    const port = getPort();
    app.listen(port,'127.0.0.1',(error)=>{
        if(error){
            const reason = error.code === 'EADDRINUSE' ? `Port ${port} is already in use.` : error.message;
            console.error(reason, 'Stop the other program, or change dashboard.port in backend-flow.config.js');
            process.exitCode = 1;
            return;
        }
        console.log('Open http://localhost:' + port)
    })
}

module.exports = {start};
