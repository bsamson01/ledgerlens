export const templates = {
 invoice: `INVOICE
Invoice Number: INV-2026-041
Supplier: Atlas Paper Co.
Issue Date: 2026-12-18
Currency: USD
Subtotal: 745.00
Tax: 111.75
Total: 856.75

Description,Quantity,Unit Price,Amount
A4 archive boxes,12,18.50,222.00
Document scanner stand,3,85.00,255.00
Label rolls,8,12.00,96.00
Storage trays,4,43.00,172.00`,
 statement: `STATEMENT
Account: DEMO-0137
Institution: Juniper Demo Credit Union
Period Start: 2026-12-01
Period End: 2026-12-31
Currency: USD
Opening Balance: 2400.00
Closing Balance: 3117.50

Date,Description,Debit,Credit,Balance
2026-12-03,Client payment,0.00,1200.00,3600.00
2026-12-06,Office supplies,195.50,0.00,3404.50
2026-12-12,Hosting,87.00,0.00,3317.50
2026-12-21,Equipment delivery,200.00,0.00,3117.50`,
 exception: `INVOICE
Invoice Number: INV-2026-092
Supplier: Beacon Fixtures Ltd.
Issue Date: 2026-12-20
Currency: USD
Subtotal: 425.00
Tax: 63.75
Total: 498.75

Description,Quantity,Unit Price,Amount
Desk lamp,5,45.00,225.00
Cable organizers,10,20.00,200.00`
};
const types={
 INVOICE:{fields:["Invoice Number","Supplier","Issue Date","Currency","Subtotal","Tax","Total"],numbers:["Subtotal","Tax","Total"],dates:["Issue Date"],headers:["Description","Quantity","Unit Price","Amount"]},
 STATEMENT:{fields:["Account","Institution","Period Start","Period End","Currency","Opening Balance","Closing Balance"],numbers:["Opening Balance","Closing Balance"],dates:["Period Start","Period End"],headers:["Date","Description","Debit","Credit","Balance"]}
};
export function csvRow(line){
 const result=[]; let val="", quoted=false;
 for(let i=0;i<line.length;i++){
  const char=line[i]; if(char==='"'){if(quoted&&line[i+1]==='"'){val+='"';i++}else quoted=!quoted;}
  else if(char===","&&!quoted){result.push(val.trim());val=""}else val+=char;
 }
 if(quoted)throw Error("Unclosed CSV quote");result.push(val.trim());return result;
}
const decimal=/^-?\d+(?:\.\d{1,2})?$/;
export const cents=(v)=>decimal.test(String(v).trim())&&Number.isSafeInteger(Math.round(Number(v)*100))?Math.round(Number(v)*100):null;
const validDate=(s)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function parseDocument(text){
 if(typeof text!=="string"||text.length>100000)throw Error("Use a text document under 100 KB.");
 const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/);
 const type=lines.find(l=>l.trim())?.trim().toUpperCase(), spec=types[type];
 if(!spec)throw Error("First line must be INVOICE or STATEMENT. See sample files for supported formats.");
 const fields={}, rows=[], warnings=[]; let inTable=false;
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();if(!line||line===type)continue;
  if(!inTable&&line.includes(",")){
   const h=csvRow(line);if(h.length!==spec.headers.length||h.some((v,j)=>v!==spec.headers[j]))throw Error("Unexpected CSV header on line "+(i+1));inTable=true;continue;
  }
  if(inTable){const values=csvRow(line);if(values.length!==spec.headers.length){warnings.push({level:"error",message:"Malformed row on line "+(i+1)});continue}rows.push({values,line:i+1});continue;}
  const m=line.match(/^([^:]+):\s*(.*)$/);
  if(m&&spec.fields.includes(m[1])){if(fields[m[1]])warnings.push({level:"error",message:"Duplicate label "+m[1]});else fields[m[1]]={value:m[2],line:i+1};}
  else warnings.push({level:"warning",message:"Unrecognized text on line "+(i+1)});
 }
 for(const k of spec.fields)if(!fields[k])fields[k]={value:"",line:null};
 if(!inTable||!rows.length)warnings.push({level:"error",message:"No recognized data rows"});
 return {type,fields,rows,headers:spec.headers,source:text,warnings};
}
export function assess(doc){
 const flags=[...doc.warnings], f=k=>doc.fields[k]?.value||"", numbers=types[doc.type].numbers, dates=types[doc.type].dates;
 const flag=(level,message)=>flags.push({level,message});
 for(const [k,v] of Object.entries(doc.fields)){
  if(!v.value.trim())flag("error","Missing "+k);
  else if(numbers.includes(k)&&cents(v.value)===null)flag("error","Invalid amount: "+k);
  else if(dates.includes(k)&&!validDate(v.value))flag("error","Invalid date: "+k);
 }
 if(!/^[A-Z]{3}$/.test(f("Currency")))flag("error","Currency must use a three-letter code");
 let computed=0, declared=0, valid=true;
 if(doc.type==="INVOICE"){
  doc.rows.forEach(({values:v,line})=>{
   const q=Number(v[1]), u=cents(v[2]), a=cents(v[3]);
   if(!/^[1-9]\d*$/.test(v[1])||!Number.isSafeInteger(q)||u===null||a===null||u<0||a<0||!Number.isSafeInteger(q*u)){flag("error","Invalid item at line "+line);valid=false;return}
   if(q*u!==a)flag("error","Item arithmetic mismatch on line "+line);
   computed+=a;
  });
  declared=cents(f("Subtotal"));
  if(valid&&declared!==null&&computed!==declared)flag("error","Line items do not match subtotal");
  const tax=cents(f("Tax")),total=cents(f("Total"));
  if(declared!==null&&tax!==null&&total!==null&&declared+tax!==total)flag("error","Subtotal + tax does not match declared total");
  computed=valid&&tax!==null?computed+tax:null; declared=total;
 }else{
  computed=cents(f("Opening Balance"));
  doc.rows.forEach(({values:v,line})=>{
   const debit=cents(v[2]),credit=cents(v[3]),balance=cents(v[4]);
   if(!validDate(v[0])||debit===null||credit===null||balance===null||debit<0||credit<0|| (debit>0&&credit>0)){flag("error","Invalid transaction on line "+line);valid=false;return}
   if(validDate(f("Period Start"))&&validDate(f("Period End"))&&(v[0]<f("Period Start")||v[0]>f("Period End")))flag("warning","Transaction outside statement period, line "+line);
   if(computed!==null&&valid){computed+=credit-debit;if(computed!==balance)flag("error","Running balance mismatch on line "+line);}
  });
  if(f("Period Start")>f("Period End"))flag("error","Statement period is reversed");
  if(!valid)computed=null;
  declared=cents(f("Closing Balance"));if(computed!==null&&declared!==null&&computed!==declared)flag("error","Computed balance does not match closing balance");
 }
 if(flags.length===0)flag("success","All structural and arithmetic checks passed");
 const totalFields=Object.keys(doc.fields).length, extracted=Object.values(doc.fields).filter(v=>v.line!==null&&v.value.trim()).length;
 return {flags,computed,declared,difference:computed===null||declared===null?null:declared-computed,coverage:Math.round(extracted/totalFields*100),ready:!flags.some(f=>f.level==="error")};
}
const csvSafe=v=>'"'+String(v).replace(/^[\t\r\n ]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
export function exportCsv(doc){return [doc.headers.map(csvSafe).join(","),...doc.rows.map(r=>r.values.map(csvSafe).join(","))].join("\r\n");}
export function exportJson(doc){return JSON.stringify({...doc,assessment:assess(doc)},null,2);}


// Net corrections, not keystroke history: source is immutable and all comparisons
// use the same parser as the initial extraction. A reversal removes the correction.
export function reviewChanges(doc){
 const original=parseDocument(doc.source),changes=[],originalRows=new Map(original.rows.map(row=>[row.line,row]));
 for(const [field,value] of Object.entries(doc.fields)){
  const before=original.fields[field]?.value??"";
  if(before!==value.value)changes.push({field,line:value.line,before,after:value.value});
 }
 for(const row of doc.rows){
  const old=originalRows.get(row.line);
  row.values.forEach((after,index)=>{const before=old?.values[index]??"";if(before!==after)changes.push({field:doc.headers[index],line:row.line,before,after});});
 }
 return changes;
}
