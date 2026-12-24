import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const chrome=process.env.CHROME_BIN||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const profile=await mkdtemp(join(tmpdir(),"ledgerlens-browser-"));
const child=spawn(chrome,["--headless","--disable-gpu","--no-first-run","--remote-debugging-port=9337","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try{
 let list;for(let i=0;i<50;i++){try{list=await(await fetch("http://127.0.0.1:9337/json")).json();break}catch{await pause(100)}}
 ws=new WebSocket(list.find(t=>t.type==="page").webSocketDebuggerUrl);
 await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});
 let n=0;const pending=new Map();ws.onmessage=e=>{const v=JSON.parse(e.data);if(pending.has(v.id)){pending.get(v.id)(v);pending.delete(v.id)}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++n;pending.set(id,v=>v.error?reject(Error(JSON.stringify(v.error))):resolve(v.result));ws.send(JSON.stringify({id,method,params}))});
 const run=async(expression)=>{const result=await call("Runtime.evaluate",{expression,returnByValue:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value};
 await call("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await call("Page.navigate",{url:"http://127.0.0.1:4179/"});for(let i=0;i<40;i++){try{if(await run("document.getElementById('coverage')?.textContent==='100%'"))break}catch{}await pause(100)}
 assert.equal(await run("document.getElementById('status').textContent"),"Ready");
 await run("document.querySelectorAll('.sample')[2].click()");
 assert.equal(await run("document.getElementById('status').textContent"),"Needs review");
 assert.equal(await run("document.getElementById('approve').disabled"),true);
 await run("document.querySelector('[aria-label=Total]').parentElement.querySelector('button').click()");
 const exception=await call("Page.captureScreenshot",{format:"png"});await writeFile("docs/exception.png",Buffer.from(exception.data,"base64"));
 await run("const f=document.querySelector('[aria-label=Total]'); f.parentElement.querySelector('button').click(); f.value='488.75'; f.dispatchEvent(new Event('input'));");
 assert.equal(await run("document.getElementById('status').textContent"),"Ready");
 assert.equal(await run("document.querySelector('.source-line.highlight').id"),"line-8");
 await run("document.getElementById('approve').click()");assert.equal(await run("document.getElementById('status').textContent"),"Confirmed");
 assert.equal(await run("document.getElementById('change-count').textContent"),"1 corrected");
 await run("document.querySelector('#changes summary').click()");
 assert.equal(await run("document.querySelector('.change-values del').textContent"),"498.75");
 assert.equal(await run("document.querySelector('.change-values strong').textContent"),"488.75");
 const reviewed=await call("Page.captureScreenshot",{format:"png"});await writeFile("docs/review-changes.png",Buffer.from(reviewed.data,"base64"));
 await run("document.querySelector('[data-filter=confirmed]').click()");
 assert.equal(await run("document.querySelectorAll('.sample').length"),1);
 await run("window.savedBlob=null; URL.createObjectURL=(blob)=>{window.savedBlob=blob;return 'blob:fake'}; HTMLAnchorElement.prototype.click=function(){};document.getElementById('json').click()");
 const audit=JSON.parse((await call("Runtime.evaluate",{expression:"window.savedBlob.text()",awaitPromise:true,returnByValue:true})).result.value);
 assert.equal(audit.reviewConfirmed,true);assert.ok(audit.reviewConfirmedAt);assert.equal(audit.changes[0].before,"498.75");assert.equal(audit.changes[0].after,"488.75");
 await run("document.querySelector('[data-filter=all]').click()");
 await run("document.querySelectorAll('.sample')[1].click()");assert.equal(await run("document.getElementById('status').textContent"),"Ready");assert.equal(await run("document.getElementById('row-title').textContent"),"Transactions");
 // Verify editable values and generated export via interception of Blob URL.
 await run("window.savedBlob=null; URL.createObjectURL=(blob)=>{window.savedBlob=blob;return 'blob:fake'}; HTMLAnchorElement.prototype.click=function(){};document.getElementById('json').click()");
 let result=await call("Runtime.evaluate",{expression:"window.savedBlob.text()",awaitPromise:true,returnByValue:true});assert.equal(JSON.parse(result.result.value).type,"STATEMENT");
 // Exercise actual browser import control with fixture payload.
 await run("const dt=new DataTransfer();dt.items.add(new File(['INVOICE\\nSupplier: Demo'], 'manual.txt',{type:'text/plain'}));document.getElementById('upload').files=dt.files;document.getElementById('upload').dispatchEvent(new Event('change'))");
 await pause(200);assert.equal(await run("document.getElementById('filename').textContent"),"manual.txt");assert.equal(await run("document.getElementById('status').textContent"),"Needs review");
 await run("document.querySelectorAll('.sample')[0].click();window.scrollTo(0,0)");
 await run("document.getElementById('raw-mode').click()");
 assert.equal(await run("document.querySelector('.raw-paper').classList.contains('paper')"),true);
 await run("document.getElementById('page-mode').click()");
 assert.equal(await run("document.querySelector('.paper-type').textContent.includes('INVOICE')"),true);
 await call("Page.reload");for(let i=0;i<40;i++){try{if(await run("document.getElementById('doc-count')?.textContent==='3' && document.getElementById('status')?.textContent==='Ready'"))break}catch{}await pause(100)}
 const desktop=await call("Page.captureScreenshot",{format:"png"});await writeFile("docs/desktop.png",Buffer.from(desktop.data,"base64"));
 await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});await pause(150);
 assert.equal(await run("document.documentElement.scrollWidth <= window.innerWidth"),true);
 const mobile=await call("Page.captureScreenshot",{format:"png"});await writeFile("docs/mobile.png",Buffer.from(mobile.data,"base64"));
 await run("document.querySelector('[data-view=review]').click()");
 assert.equal(await run("document.querySelector('.workspace').dataset.view"),"review");
 const mobileReview=await call("Page.captureScreenshot",{format:"png"});await writeFile("docs/mobile-review.png",Buffer.from(mobileReview.data,"base64"));
 console.log("Browser smoke PASS: source evidence, exception correction, review, sample switch, export, file import, mobile layout, review change set, approval timestamp and inbox filtering.");
}finally{ws?.close();child.kill();await new Promise(r=>child.on("exit",r));await rm(profile,{recursive:true,force:true})}
