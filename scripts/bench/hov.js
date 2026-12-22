// node hov.js PORT THEME : what entering each thing costs: style, paint, raster, new layers
const {chromium}=require('playwright');const [port,theme,W='1720',H='665']=process.argv.slice(2);(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:+W,height:+H}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:${port}/?entrance=0&theme=${theme}`);await p.waitForTimeout(7000);const c=await p.context().newCDPSession(p);let ev=[];c.on('Tracing.dataCollected',d=>ev.push(...d.value));
let L=[];c.on('LayerTree.layerTreeDidChange',d=>{if(d.layers)L=d.layers});await c.send('DOM.enable');await c.send('LayerTree.enable');
const targets=[['floor',null],['gate1','.gate:not([inert]) >> nth=0'],['floor',null],['gate2','.gate:not([inert]) >> nth=1'],['floor',null],['clock','#clock'],['floor',null],['works','#works'],['floor',null],['bell','.bell .bl-plate >> nth=0'],['floor',null],['desk','#desk'],['floor',null],['mast','#masthead'],['floor',null]];
for(const [n,sel] of targets){let x=+W/2+60,y=+H*.9;if(sel){const q=await p.locator(sel).first().boundingBox().catch(()=>null);if(!q){console.log(n,'none');continue}x=q.x+q.width/2;y=q.y+q.height*.55}
ev=[];const l0=new Set(L.map(l=>l.layerId));let added=new Set(),mpx=0;await c.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:['devtools.timeline','cc']}});
await p.mouse.move(x-3,y);await p.mouse.move(x,y);for(let i=0;i<12;i++){await p.waitForTimeout(100);L.forEach(l=>{if(!l0.has(l.layerId)&&!added.has(l.layerId)){added.add(l.layerId);if(l.drawsContent)mpx+=l.width*l.height}})}
const done=new Promise(r=>c.once('Tracing.tracingComplete',r));await c.send('Tracing.end');await done;const s={};ev.filter(e=>e.ph==='X'&&e.dur).forEach(e=>{const o=s[e.name]=s[e.name]||[0,0,0];o[0]++;o[1]+=e.dur/1000;o[2]=Math.max(o[2],e.dur/1000)});const f=k=>s[k]?`${k} n${s[k][0]} ${s[k][1].toFixed(0)}ms max${s[k][2].toFixed(0)}`:'';
console.log(n.padEnd(6),'newLayers',added.size,(mpx/1e6).toFixed(1)+'Mpx','|',['UpdateLayoutTree','Layout','Paint','Commit','RasterTask'].map(f).join(' | '))}
await b.close()})()
