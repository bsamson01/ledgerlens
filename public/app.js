import {templates,parseDocument,assess,exportCsv,exportJson} from "./parser.js";
const $=id=>document.getElementById(id);
const samples=[["invoice","Supplier invoice","INV-2026-041"],["statement","Bank statement","DEMO-0137"],["exception","Invoice · exception","INV-2026-092"]];
let doc,selected,confirmed=false;
const el=(name,cls,txt)=>{const x=document.createElement(name);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x;};
function load(text,name,key){
 try{doc=parseDocument(text);selected=key;confirmed=false;$("filename").textContent=name;$("error").hidden=true;render();}catch(err){$("error").hidden=false;$("error").textContent=err.message;}
}
function sampleButtons(){ $("samples").replaceChildren(...samples.map(([key,name,code],i)=>{
 const b=el("button","sample"+(selected===key?" selected":""));const icon=el("span","sample-icon",key==="statement"?"▤":"▧");const label=el("div");label.append(el("strong","",name),el("small","",code));
 b.append(icon,label);if(i===2)b.append(el("span","attention","•"));b.onclick=()=>load(templates[key],name,key);return b;
 }));}
function source(){ $("source").replaceChildren(...doc.source.split(/\r?\n/).map((line,i)=>{const e=el("div","source-line");e.id="line-"+(i+1);e.append(el("span","line-no",i+1),el("span","line-code",line||" "));return e;})); }
function highlight(line){document.querySelectorAll(".source-line.highlight").forEach(x=>x.classList.remove("highlight"));let lineEl=$("line-"+line);if(lineEl){lineEl.classList.add("highlight");lineEl.scrollIntoView({behavior:"smooth",block:"nearest"});}}
function inputField(v,k){const row=el("div","field");const label=el("label","field-label",k);const box=el("div","field-value");const input=el("input");input.value=v.value;input.setAttribute("aria-label",k);input.onfocus=()=>highlight(v.line);input.oninput=()=>{v.value=input.value;v.corrected=true;badge.textContent="EDITED";badge.className="evidence corrected";confirmed=false;metrics();};
 const badge=el("button","evidence",v.corrected?"EDITED":v.line?"L"+v.line:"MISSING");badge.onclick=()=>highlight(v.line);
 if(v.corrected)badge.classList.add("corrected");box.append(input,badge);label.htmlFor=input.id="field-"+k.replaceAll(" ","-");row.append(label,box);return row;}
const money=(v)=>v===null?"—":(v/100).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
function metrics(){
 const a=assess(doc);$("coverage").textContent=a.coverage+"%";$("delta").textContent=money(a.difference);$("delta").className=a.difference?"bad":"";
 $("status").textContent=confirmed?"Confirmed":a.ready?"Ready":"Needs review";$("status").className="status "+(a.ready?"good":"bad");
 $("flag-count").textContent=a.flags.filter(v=>v.level!=="success").length+" exceptions detected";
 $("flags").replaceChildren(...a.flags.map(v=>{const row=el("div","flag "+v.level);row.append(el("span","flag-icon",v.level==="success"?"✓":v.level==="error"?"!":"·"),el("span","",v.message));return row;}));
 $("approve").disabled=!a.ready||confirmed;$("approve").textContent=confirmed?"✓ Review confirmed":"Confirm review";$("review-note").textContent=confirmed?"Record confirmed. Exports include current corrected values.":a.ready?"Checks passed. Confirm the review before handover.":"Resolve validation errors before confirming.";
}
function render(){sampleButtons();source();$("fields").replaceChildren(...Object.entries(doc.fields).map(([k,v])=>inputField(v,k)));
 $("row-title").textContent=doc.type==="INVOICE"?"Line items":"Transactions";$("row-count").textContent=doc.rows.length+" records";
 const head=el("tr");head.append(...doc.headers.map(h=>el("th","",h)));$("thead").replaceChildren(head);
 $("tbody").replaceChildren(...doc.rows.map(row=>{const tr=el("tr");row.values.forEach((v,j)=>{const td=el("td");const input=el("input");input.value=v;input.setAttribute("aria-label",doc.headers[j]+" line "+row.line);input.onfocus=()=>highlight(row.line);input.oninput=()=>{row.values[j]=input.value;row.corrected=true;confirmed=false;metrics()};td.append(input);tr.append(td)});return tr}));metrics();}
function download(text,ext,mime){const a=el("a");a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download="ledgerlens-record."+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$("upload-nav").onclick=()=>$("upload").click();$("review-nav").onclick=()=>document.querySelector(".workspace").scrollIntoView({behavior:"smooth"});
$("upload").onchange=async e=>{const file=e.target.files[0];if(!file)return;if(file.size>100000){$("error").hidden=false;$("error").textContent="File must be under 100 KB.";return;}load(await file.text(),file.name,null);e.target.value=""};
$("approve").onclick=()=>{if(assess(doc).ready){confirmed=true;metrics()}};
$("json").onclick=()=>download(exportJson({...doc,reviewConfirmed:confirmed}),"json","application/json");
$("csv").onclick=()=>download(exportCsv(doc),"csv","text/csv");
load(templates.invoice,"Supplier invoice","invoice");
