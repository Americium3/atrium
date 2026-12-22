// ./sem.sh node sound-render.js PORT TAKES [filter]: every sound through Sound.render -> wav/NAME.TAKE.wav (32-bit float stereo)
const {chromium}=require('playwright');const fs=require('fs');
const JOBS=[['gate.enter',{note:72},2.5],['gate.enter',{note:86},2.5,'hi'],['gate.enter',{note:69},2.5,'lo'],['gate.press',{},1],['gate.open',{to:'salon'},3],['gate.open',{to:'bureau'},3,'bureau'],
['gate.dark',{},1.6],['gate.up',{},2.6],['gate.down',{},2.4],['throw.pull',{},1.2],['throw.break',{},1.4],['throw.make',{to:'salon'},3.4],['throw.make',{to:'bureau'},3.4,'bureau'],['throw.seat',{},1.6],
['throw.releaf',{},3],['throw.landed',{},1.8],['ledger.open',{},2],['ledger.close',{},1.8],['ledger.drop',{},1.4],['ledger.dwell',{ms:420},1.8],['ledger.read',{},2],['ledger.stamp',{n:6,step:40,ms:420},2],
['ledger.stamp',{n:40,step:16,ms:420},2.4,'40'],['ledger.stamp',{n:100,step:6.4,ms:420},2.4,'100'],['ledger.chip',{},1.2],['prefs.open',{},1.6],['prefs.close',{},1.4],['set.theme',{},1.2],['set.lang',{},1.2],['set.ui',{},1.2],['set.motion',{},1.2],
['set.sound',{},1.6],['set.same',{},1],['sound.on',{},3.6],['theme.onyx',{},3.6],['theme.ivory',{},3.8],['plate.open',{},1.8],['plate.close',{},1.4],['bell.enter',{note:69},2,'lo'],['bell.enter',{note:84},2],['bell.ring',{note:69},3.4,'lo'],['bell.ring',{note:84},3.4],['bell.answer',{note:69},3,'lo'],['bell.answer',{note:84},3],['hour',{},6.8],['live',{},4],['hover',{},.8],
['room',{},16],['room',{day:true},16,'day']];
(async()=>{const [port,takes,filter]=process.argv.slice(2);const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:800}});
p.on('pageerror',e=>console.log('PAGEERROR',e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU|GL Driver/.test(m.text()))console.log('console:',m.text())});
await p.goto(`http://127.0.0.1:${port}/?theme=onyx&entrance=0&fx=2&motion=reduced`);await p.waitForFunction(()=>window.Sound&&document.documentElement.classList.contains('is-live'),null,{timeout:30000});
const names=await p.evaluate(()=>Sound.names);for(const n of names)if(!JOBS.some(j=>j[0]===n))console.log('NOT RENDERED',n);
for(const [n,d,s,tag] of JOBS){const full=n+(tag?'-'+tag:'');if(filter&&!new RegExp(filter).test(full))continue;
 for(let k=0;k<(n==='room'?1:+takes);k++){const b64=await p.evaluate(async([n,d,s])=>{const f=await Sound.render(n,d,s);const u=new Uint8Array(f.buffer);let o='';for(let i=0;i<u.length;i+=32768)o+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(o)},[n,d,s]);
 const data=Buffer.from(b64,'base64'),h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+data.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(3,20);h.writeUInt16LE(2,22);h.writeUInt32LE(48000,24);h.writeUInt32LE(384000,28);h.writeUInt16LE(8,32);h.writeUInt16LE(32,34);h.write('data',36);h.writeUInt32LE(data.length,40);
 fs.writeFileSync(`wav/${full}.${k}.wav`,Buffer.concat([h,data]));}}
await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
