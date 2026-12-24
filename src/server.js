import { createServer } from "node:http";
import {readFile} from "node:fs/promises";
const assets = {"/":"index.html","/style.css":"style.css","/app.js":"app.js","/parser.js":"parser.js"};
const mime = {html:"text/html",css:"text/css",js:"text/javascript"};
const port = Number(process.env.PORT||4179);
createServer(async(req,res)=>{
 if(!["GET","HEAD"].includes(req.method)){res.writeHead(405).end();return}
 const path=assets[(req.url||"").split("?")[0]];
 if(!path){res.writeHead(404).end("Not found");return}
 try{const body=await readFile(new URL("../public/"+path,import.meta.url));res.writeHead(200,{"Content-Type":mime[path.split(".").pop()]+"; charset=utf-8","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'","Referrer-Policy":"no-referrer","Cache-Control":"no-store"});res.end(req.method==="HEAD"?undefined:body)}catch{res.writeHead(500).end("Error")}
}).listen(port,"127.0.0.1",()=>console.log("LedgerLens → http://127.0.0.1:"+port));
