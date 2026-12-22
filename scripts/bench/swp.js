// node swp.js PORT THEME [ms] : long tasks and their inside while the pointer sweeps
const {chromium}=require('playwright');const [port,theme,ms='4000']=process.argv.slice(2);(async()=>{const b=await chromium.launch();const W=3440,H=1330;const p=await b.newPage({viewport:{width:W,height:H}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:${port}/?entrance=0&theme=${theme}`);await p.waitForTimeout(9000);const c=await p.context().newCDPSession(p);const ev=[];c.on('Tracing.dataCollected',d=>ev.push(...d.value));
await p.mouse.move(W/2,H*.97);await p.waitForTimeout(3000);
await c.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:['devtools.timeline','disabled-by-default-devtools.timeline','v8.execute','blink','blink.user_timing']}});
const t0=Date.now();let n=0;while(Date.now()-t0<+ms){const t=performance.now()/1000;await p.mouse.move(W/2+W*.44*Math.sin(t*2.1),H*.42+H*.3*Math.cos(t*2.9));n++;await p.waitForTimeout(4)}
const done=new Promise(r=>c.once('Tracing.tracingComplete',r));await c.send('Tracing.end');await done;
const main=ev.filter(e=>e.ph==='X'&&e.dur);const tid={};main.filter(e=>e.name==='UpdateLayoutTree'||e.name==='Layerize').forEach(e=>tid[e.pid+':'+e.tid]=(tid[e.pid+':'+e.tid]||0)+1);const key=Object.keys(tid).sort((a,b)=>tid[b]-tid[a])[0];
const M=main.filter(e=>e.pid+':'+e.tid===key);const tot={};M.forEach(e=>{const o=tot[e.name]=tot[e.name]||{n:0,ms:0,max:0};o.n++;o.ms+=e.dur/1000;o.max=Math.max(o.max,e.dur/1000)});
console.log(port,theme,'moves',n);console.log(Object.entries(tot).sort((a,b)=>b[1].ms-a[1].ms).slice(0,22).map(([k,o])=>`${k} n${o.n} ${o.ms.toFixed(0)}ms max${o.max.toFixed(1)}`).join('\n'));
const tasks=M.filter(e=>/RunTask/.test(e.name)).sort((a,b)=>b.dur-a.dur).slice(0,8);for(const t of tasks){const ins=M.filter(e=>e!==t&&e.ts>=t.ts&&e.ts+e.dur<=t.ts+t.dur&&e.dur>1500).sort((a,b)=>b.dur-a.dur).slice(0,8);console.log('\nTASK',(t.dur/1000).toFixed(1),'at',((t.ts-M[0].ts)/1e6).toFixed(2));ins.forEach(e=>console.log('  ',e.name,(e.dur/1000).toFixed(1),JSON.stringify(e.args&&(e.args.data||e.args.beginData||e.args)||{}).slice(0,220)))}
await b.close()})()
