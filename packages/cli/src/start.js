const express = require('express')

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
        const { routes, graph } = readProject();
        lastGraph = graph;
        problem = null;
        console.log('Graph updated:', routes.length, 'routes');
    }catch(error){
        problem = error.message;
        console.error(problem);
    }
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

    app.listen(4000,'127.0.0.1',()=>{
        console.log('Open http://localhost:4000')
    })
}

module.exports = {start};
