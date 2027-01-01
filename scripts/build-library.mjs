import { readFile, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const catalog = JSON.parse(
  await readFile(new URL("library/catalog.json", root), "utf8"),
);
const records = await Promise.all(
  catalog.map(async (item) => ({
    ...item,
    content: await readFile(new URL(item.file, root), "utf8"),
  })),
);
const json = JSON.stringify(records).replace(/</g, "\\u003c");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AntiSlop — Design library</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#202622;background:#f5f4ef;font:16px/1.5 system-ui,sans-serif}header,main,footer{max-width:1360px;margin:auto;padding:20px 34px}header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #d3d6d0;gap:18px}header strong{font-size:23px;letter-spacing:-.04em}header a{color:#244b38;font-size:14px}h1{font-size:clamp(36px,6vw,62px);letter-spacing:-.055em;line-height:1.1;margin:20px 0 10px}h2,h3,p{margin:0}p{color:#505d53}main>.intro{max-width:760px;margin-bottom:26px}.filters{display:grid;grid-template-columns:1fr 200px 200px;gap:12px;margin:22px 0 10px}label{display:block;font-size:13px;font-weight:650;margin-bottom:5px}input,select{font:inherit;min-height:42px;width:100%;padding:9px 12px;color:#202622;background:#fff;border:1px solid #969f95;border-radius:4px}.layout{display:grid;grid-template-columns:minmax(270px,1fr) minmax(0,1.25fr);align-items:start;gap:24px;margin-top:18px}.items{display:grid;gap:9px;max-height:76vh;overflow:auto;padding:1px}.item{background:white;border:1px solid #d6d9d2;border-radius:5px;padding:15px;text-align:left;cursor:pointer;color:inherit;font:inherit}.item[aria-pressed=true]{border:2px solid #245239;padding:14px;background:#f5faf4}.item strong{display:block;font-size:17px;line-height:1.25}.item span{display:block;font-size:13px;color:#56665b;margin-top:4px}.item img{width:100%;max-height:150px;object-fit:cover;object-position:top;border:1px solid #d6d9d2;margin-top:8px}.detail{position:sticky;top:12px;background:#fff;border:1px solid #d6d9d2;border-radius:5px;padding:22px;min-height:300px;min-width:0}.detail h2{font-size:24px;line-height:1.2}.detail .meta{font-size:13px;margin:6px 0 14px}.detail img{width:100%;border:1px solid #d6d9d2;border-radius:3px}.actions{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}.actions button,.actions a{font:inherit;font-size:14px;display:inline-block;text-decoration:none;border-radius:4px;border:1px solid #315d46;padding:9px 13px;background:white;color:#315d46;cursor:pointer}.actions button{background:#315d46;color:white}.actions :focus-visible,input:focus-visible,select:focus-visible,.item:focus-visible{outline:3px solid #285c8c;outline-offset:2px}pre{font:15px/1.55 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;background:#f7f7f4;padding:16px;border-radius:4px;max-height:55vh;overflow:auto;margin:12px 0 0;user-select:text}#status{font-size:13px;color:#315d46;min-height:20px}footer{border-top:1px solid #d3d6d0;font-size:13px;color:#56665b} @media(max-width:760px){header,main,footer{padding:16px}.filters{grid-template-columns:1fr 1fr}.filters>div:first-child{grid-column:1/-1}.layout{grid-template-columns:1fr}.detail{position:static}.items{max-height:320px}.detail pre{max-height:none}}
</style></head><body>
<header><strong>AntiSlop<span style="color:#315d46">.</span></strong><nav><a href="studio.html">Design studio</a> · <a href="../README.md">Project README</a></nav></header>
<main><div class="intro"><h1>Design with intention.</h1><p>Offline prompts, practical guides, reusable agent workflows, visual studies and licensed-source links. Search, select and copy the material you need.</p></div>
<div class="filters"><div><label for="query">Search library</label><input id="query" type="search" placeholder="e.g. SaaS, typography, accessibility"></div><div><label for="kind">Type</label><select id="kind"><option value="">All types</option></select></div><div><label for="category">Category</label><select id="category"><option value="">All categories</option></select></div></div>
<p id="count" aria-live="polite"></p><div class="layout"><div class="items" id="items" aria-label="Library results"></div><section class="detail" id="detail" aria-label="Selected library entry"></section></div>
</main><footer>AntiSlop original content · MIT. External assets remain subject to their individual licenses.</footer>
<script type="application/json" id="catalog">${json}</script>
<script>
"use strict";
const records=JSON.parse(document.getElementById("catalog").textContent);
const el=id=>document.getElementById(id), query=el("query"),kind=el("kind"),category=el("category"),items=el("items"),detail=el("detail");
const make=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node};
const kinds={prompt:"Prompts",guide:"Guides",skill:"Agent skills",resource:"Asset sources",reference:"Visual references"};
for(const [key,label] of Object.entries(kinds)){const o=make("option",label);o.value=key;kind.append(o)}
for(const name of [...new Set(records.map(r=>r.category))].sort()){const o=make("option",name);o.value=name;category.append(o)}
let selected="anti-slop-master";
function link(label,href){const a=make("a",label);a.href=href;return a}
function show(r){
 detail.replaceChildren();
 if(!r){detail.append(make("h2","No matching entries"),make("p","Try a different search or category."));return}
 const h=make("h2",r.title),meta=make("p",kinds[r.kind]+" · "+r.category+(r.license?" · "+r.license:""));meta.className="meta";
 detail.append(h,meta,make("p",r.description));
 if(r.image){const img=make("img");img.src="../"+r.image;img.alt=r.title+" original interface example";detail.append(img)}
 const actions=make("div");actions.className="actions";
 const copy=make("button",r.kind==="prompt"?"Copy prompt":"Copy text");copy.type="button";
 const status=make("p");status.id="status";status.setAttribute("role","status");
 const pre=make("pre",r.content);pre.tabIndex=0;
 copy.addEventListener("click",async()=>{try{if(!navigator.clipboard)throw Error("clipboard unavailable");await navigator.clipboard.writeText(r.content);status.textContent="Copied to clipboard."}catch{const range=document.createRange();range.selectNodeContents(pre);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);try{if(document.execCommand("copy")){status.textContent="Copied to clipboard.";sel.removeAllRanges();return}}catch{}status.textContent="Text selected. Press Ctrl+C or Cmd+C to copy."}});
 actions.append(copy,link("Open source", "../"+r.file));
 if(r.demo)actions.append(link("Open demo","../"+r.demo));
 if(r.url)actions.append(link("Visit provider",r.url));
 if(r.licenseUrl)actions.append(link("License terms",r.licenseUrl));
 detail.append(actions,status,pre);
}
function render(){
 const terms=query.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
 const filtered=records.filter(r=>(!kind.value||r.kind===kind.value)&&(!category.value||r.category===category.value)&&terms.every(t=>[r.id,r.title,r.description,r.category,r.license||""].join(" ").toLowerCase().includes(t)));
 el("count").textContent=filtered.length+" matching "+(filtered.length===1?"entry":"entries");
 if(!filtered.some(r=>r.id===selected))selected=filtered[0]?.id;
 items.replaceChildren();
 for(const r of filtered){const b=make("button");b.type="button";b.className="item";b.setAttribute("aria-pressed",String(r.id===selected));b.append(make("strong",r.title),make("span",r.category+" · "+r.description));if(r.image){const img=make("img");img.src="../"+r.image;img.alt="";b.append(img)}b.addEventListener("click",()=>{selected=r.id;for(const node of items.children)node.setAttribute("aria-pressed","false");b.setAttribute("aria-pressed","true");show(r)});items.append(b)}
 show(filtered.find(r=>r.id===selected));
}
query.addEventListener("input",render);kind.addEventListener("change",render);category.addEventListener("change",render);render();
</script></body></html>`;
await writeFile(new URL("library/index.html", root), html);
console.error("Built offline library with " + records.length + " entries.");
