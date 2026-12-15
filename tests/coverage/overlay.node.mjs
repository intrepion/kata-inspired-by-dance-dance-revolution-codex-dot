import test from 'node:test';
import assert from 'node:assert/strict';
import {routes,chart} from '../../src/charts.ts';
import {defaults} from '../../src/save.ts';
test('route activation, focus interruption and tutorial preserve playable overlay state',async()=>{
 const nodes=new Map(),handlers={},docHandlers={};
 let context, frame, allow=false, stored, deferred, holdActivation=false;
 const prior={...defaults(),records:{'glass-1':{score:1,grade:'D',combo:1,accuracy:.01}}};
 const oscillatorSchedules=[];
 const nop=()=>{};
 const ctx=new Proxy({},{get:(o,k)=>o[k]??nop});
 const node=()=>({connect(){},disconnect(){},start(){},stop(){}});
 class AudioContext {
   constructor(){context=this;}
   state='suspended'; currentTime=12; sampleRate=8000; destination={};
   async resume(){if(holdActivation)await new Promise(resolve=>deferred=resolve);this.state=allow?'running':'suspended';}
   createGain(){return {...node(),gain:{setTargetAtTime:nop,setValueAtTime:nop,exponentialRampToValueAtTime:nop}};}
   createBuffer(_,size){const samples=[new Float32Array(size),new Float32Array(size)];return {getChannelData:i=>samples[i]};}
   createBufferSource(){return node();}
   createOscillator(){return {...node(),frequency:{value:0},start(t){oscillatorSchedules.push(t)}};}
 }
 const el=id=>{
   if(!nodes.has(id))nodes.set(id,{open:false,dataset:{},classList:{toggle:nop,remove:nop,add:nop},
     addEventListener(n,f){this[n]=f},getContext:()=>ctx,getBoundingClientRect:()=>({width:600,height:500}),
     showModal(){this.open=true},close(){this.open=false}});
   return nodes.get(id);
 };
 const pad=[0,1,2,3].map(i=>{const p=el('pad'+i);p.dataset.lane=String(i);p.setPointerCapture=nop;return p});
 const route=el('route'),level=el('level');route.dataset.route='1';level.dataset.level='1';
 const document={body:el('body'),getElementById:el,querySelector:s=>s==='#app'?el('app'):pad.find(p=>s===`[data-lane="${p.dataset.lane}"]`)??null,
   querySelectorAll:s=>s==='[data-lane]'||s==='.pads button'?pad:s==='[data-route]'?[route]:s==='[data-level]'?[level]:s==='[data-route],[data-level]'?[route,level]:[],
   addEventListener:(n,f)=>docHandlers[n]=f};
 Object.assign(globalThis,{document, window:{addEventListener:(n,f)=>handlers[n]=f},AudioContext,
   devicePixelRatio:1,requestAnimationFrame(f){frame=f},localStorage:{getItem:()=>JSON.stringify(prior),setItem(k,v){assert.equal(k,'switchyard-v1');stored=JSON.parse(v)}}});
 await import('../../src/main.ts');
 const flushed=()=>new Promise(resolve=>setImmediate(resolve));
 assert.match(el('overlay-title').textContent,/Your route awaits/);
 pad[0].pointerdown({preventDefault:nop,pointerId:99});
 pad[0].pointerup({pointerId:99});
 el('pause').onclick();
 el('overlay').pointerdown({preventDefault(){assert.fail('inactive calibration listener');}});
 docHandlers.visibilitychange();
 handlers.keydown({code:'Escape'});
 handlers.keydown({code:'KeyZ'});
 el('start').onclick(); await flushed();
 assert.match(el('overlay-text').textContent,/Audio is unavailable/);assert.equal(el('overlay').hidden,false);
 allow=true;el('start').onclick();await flushed();
 assert.equal(el('status').textContent,'SIGNAL LIVE');assert.equal(el('overlay').hidden,true);
 frame();assert.ok(Number(el('field').dataset.songTime)<0);
 handlers.blur();
 assert.equal(el('status').textContent,'PAUSED');assert.match(el('start').textContent,/Resume/);
 el('help').onclick();assert.equal(el('tutorial').open,true);
 handlers.keydown({code:'Escape'});assert.equal(el('status').textContent,'PAUSED');
 el('close-help').onclick();assert.equal(el('tutorial').open,false);
 el('start').onclick();await flushed();
 assert.equal(el('status').textContent,'SIGNAL LIVE');
 context.currentTime+=1;frame();
 document.hidden=true;docHandlers.visibilitychange();assert.equal(el('status').textContent,'PAUSED');
 el('exit').onclick();assert.match(el('overlay-title').textContent,/Your route awaits/);
 document.hidden=false;
 route.onclick();level.onclick();
 assert.match(el('route-label').textContent,/GLASS JUNCTION.*EXPRESS/);
 el('volume').value='40';el('volume').oninput();
 el('reduced').checked=true;el('reduced').onchange();
 assert.equal(stored.volume,.4);assert.equal(stored.reduced,true);
 await el('calibrate').onclick();
 assert.match(el('overlay-title').textContent,/Tap Space/);
 const first=oscillatorSchedules.at(-12);
 assert.equal(first,context.currentTime+1);
 for(let i=0;i<7;i++){
   context.currentTime=first+i*.6+.02;
   handlers.keydown({code:'Space',preventDefault:nop});
   handlers.keydown({code:'Space',repeat:true,preventDefault:nop});
   handlers.keyup({code:'Space'});
 }
 frame();assert.match(el('overlay-text').textContent,/7 unique taps/);
 context.currentTime=first+8;frame();
 assert.match(el('overlay-title').textContent,/Timing calibrated/);assert.equal(stored.offset,20);
 await el('calibrate').onclick();
 context.currentTime=oscillatorSchedules.at(-12)+8;frame();
 assert.match(el('overlay-title').textContent,/Not enough taps/);assert.equal(stored.offset,20);
 el('start').onclick();await flushed();
 const zero=context.currentTime+.08+2;
 const actions=chart(routes[1],1).flatMap(({lane,time,end})=>[
   [time,lane,'keydown'],[end??time+.002,lane,'keyup']
 ]).sort((a,b)=>a[0]-b[0]);
 for(const [t,lane,event] of actions){
   context.currentTime=zero+t+.02;
   handlers[event]({code:['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'][lane],preventDefault:nop});
   frame();
 }
 context.currentTime=zero+34*60/routes[1].bpm+.05;frame();
 assert.match(el('overlay-title').textContent,/Route complete/);
 assert.ok(stored.records['glass-1'].score>prior.records['glass-1'].score);
 assert.match(el('record').textContent,/PERSONAL BEST/);

 // Recover from locked audio without leaving the calibration panel half-started.
 allow=false;
 context.state='suspended';
 await el('calibrate').onclick();
 assert.match(el('overlay-text').textContent,/Audio unavailable/);
 assert.match(el('overlay-title').textContent,/Your route awaits/);
 allow=true;
 await el('calibrate').onclick();
 el('overlay').pointerdown({preventDefault:nop});
 handlers.keydown({code:'Escape'});
 assert.match(el('overlay-title').textContent,/Your route awaits/);

 await el('calibrate').onclick();
 handlers.blur();
 assert.match(el('overlay-text').textContent,/Interrupted/);
 assert.equal(stored.offset,20);

 // Settings still work in memory when local persistence fails.
 localStorage.setItem=()=>{throw Error('Quota unavailable');};
 el('lead').value='2.3';el('lead').oninput();
 assert.equal(el('lead-value').textContent,'2.3 s');
 assert.match(el('storage').textContent,/Storage unavailable/);
 el('offset').value='-15';el('offset').oninput();
 assert.equal(el('offset-value').textContent,'-15 ms');
 assert.equal(stored.offset,20);

 el('start').onclick();await flushed();
 const chosen=el('route-label').textContent;
 route.dataset.route='0';route.onclick();
 level.dataset.level='0';level.onclick();
 assert.equal(el('route-label').textContent,chosen,'a live route cannot be replaced by changing menu selection');
 handlers.keydown({code:'Escape'});
 assert.equal(el('status').textContent,'PAUSED');
 handlers.keydown({code:'Escape'});await flushed();
 assert.equal(el('status').textContent,'SIGNAL LIVE');
 pad[0].pointerdown({preventDefault:nop,pointerId:13});
 pad[0].pointercancel({pointerId:13});
 handlers.blur();
 assert.equal(el('status').textContent,'PAUSED');
 frame();
 assert.ok(Number.isFinite(Number(el('field').dataset.songTime)));

 globalThis.devicePixelRatio=0;frame();
 assert.equal(el('field').width,600);
 context.state='suspended';allow=false;
 el('pause').onclick();await flushed();
 assert.equal(el('status').textContent,'PAUSED');
 assert.match(el('overlay-text').textContent,/Audio activation failed/);
 allow=true;holdActivation=true;
 el('pause').onclick();assert.equal(el('status').textContent,'STARTING');
 el('exit').onclick();deferred();await flushed();
 assert.equal(el('status').textContent,'MENU');
 el('start').onclick();assert.equal(el('status').textContent,'STARTING');
 handlers.blur();deferred();await flushed();
 assert.equal(el('status').textContent,'MENU');
 assert.match(el('overlay-text').textContent,/Interrupted/);

 // A canceled activation that rejects later must not replace the menu.
 allow=false;
 el('start').onclick();el('exit').onclick();deferred();await flushed();
 assert.match(el('overlay-title').textContent,/Your route awaits/);
 assert.doesNotMatch(el('overlay-text').textContent,/Audio is unavailable/);

 const staleCalibration=el('calibrate').onclick();
 el('exit').onclick();deferred();await staleCalibration;
 assert.match(el('overlay-title').textContent,/Your route awaits/);
 assert.doesNotMatch(el('overlay-text').textContent,/Audio unavailable/);
 allow=true;

 const calibration=el('calibrate').onclick();
 assert.equal(el('status').textContent,'STARTING');
 el('help').onclick();
 deferred();await calibration;
 assert.equal(el('status').textContent,'MENU');
 el('close-help').onclick();
 holdActivation=false;
 await el('calibrate').onclick();
 context.state='suspended';frame();
 assert.equal(el('status').textContent,'MENU');
 assert.match(el('overlay-text').textContent,/Interrupted/);

 await el('calibrate').onclick();
 const negative=oscillatorSchedules.at(-12);
 for(let i=0;i<6;i++){
  context.currentTime=negative+i*.6-.04;
  el('overlay').pointerdown({preventDefault:nop});
 }
 context.currentTime=negative+8;frame();
 assert.match(el('overlay-text').textContent,/-40 ms offset saved/);

 el('start').onclick();await flushed();
 el('help').onclick();aDialog();
 el('tutorial-done').onclick();
 el('pause').onclick();await flushed();
 assert.equal(el('status').textContent,'SIGNAL LIVE');
 el('pause').onclick();assert.equal(el('status').textContent,'PAUSED');
 el('start').onclick();await flushed();

 // Two physical sources owning one lane must not hit or release twice.
 const held={code:'ArrowLeft',preventDefault:nop};
 handlers.keydown(held);handlers.keydown(held);
 handlers.keydown({...held,repeat:true});
 pad[0].pointerdown({preventDefault:nop,pointerId:21});
 pad[0].pointerup({pointerId:22});
 pad[0].pointerup({pointerId:21});
 handlers.keyup(held);
 context.state='suspended';frame();
 assert.equal(el('status').textContent,'PAUSED');

 allow=true;
 el('restart').onclick();await flushed();
 context.currentTime+=60;frame();
 assert.match(el('overlay-title').textContent,/Route failed \/ F/);
 assert.ok(stored.records['glass-1'].score>0,'a failed replay must not replace the best score');
 function aDialog(){assert.equal(el('tutorial').open,true);assert.equal(el('status').textContent,'PAUSED');}
});
