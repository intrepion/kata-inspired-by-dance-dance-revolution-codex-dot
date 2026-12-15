import {test} from 'node:test';import assert from 'node:assert/strict';
import {chart,routes} from '../src/charts';import {Engine} from '../src/engine';import {Calibration,Generation} from '../src/calibration';import {normalize,readSave,writeSave,defaults} from '../src/save';
test('every chart is playable with at most two simultaneous lanes, no overlaps, and perfect maximum',()=>{for(const r of routes)for(let l=0;l<3;l++){
 const ns=chart(r,l);assert.ok(ns.length>=30);assert.equal(new Set(ns.map(n=>n.id)).size,ns.length);
 for(const n of ns){assert.ok(n.time>=0);const chord=ns.filter(x=>x.time===n.time);assert.ok(chord.length<=2);assert.equal(new Set(chord.map(x=>x.lane)).size,chord.length);const next=ns.find(x=>x.lane===n.lane&&x.time>n.time);if(next)assert.ok((n.end??n.time)<next.time);}
 if(l>0){assert.ok(ns.some(n=>n.end!==undefined));assert.ok(ns.some(n=>ns.some(x=>x.id!==n.id&&x.time===n.time)));}
 const e=new Engine(ns);const events=ns.flatMap(n=>[{time:n.time,lane:n.lane,press:true},{time:(n.end??n.time)+.001,lane:n.lane,press:false}]).sort((a,b)=>a.time-b.time);
 for(const ev of events){if(ev.press)e.press(ev.lane,ev.time);else e.release(ev.lane,ev.time);}e.update(30);assert.equal(e.score,e.maximum);assert.equal(e.grade,'S');
}});
test('calibration skips do not allow duplicate taps on an earlier click',()=>{const c=new Calibration(10);c.tap(10.02);assert.equal(c.tap(10.03),false);c.tap(11.22);assert.equal(c.tap(11.23),false);for(const i of [3,5,7,9])c.tap(10+i*.6+.02);assert.equal(c.samples.length,6);assert.equal(c.result(),20);assert.equal(c.tap(100),false);});
test('calibration requires six unique samples and uses median/clamp',()=>{const c=new Calibration(0);for(let i=0;i<5;i++)c.tap(i*.6+.22);assert.equal(c.result(),null);c.tap(3.22);assert.equal(c.result(),200);});
test('older audio activation is invalid after pause/restart/menu generation',async()=>{const g=new Generation();const old=g.next();const deferred=Promise.resolve().then(()=>g.valid(old));g.next();assert.equal(await deferred,false);const newer=g.next();assert.equal(g.valid(newer),true);});
test('malformed and future saves fall back; invalid records cannot poison display',()=>{assert.deepEqual(readSave({getItem:()=>'{',setItem:()=>{}}),defaults());assert.deepEqual(normalize({version:2}),defaults());const s=normalize({version:1,offset:999,volume:NaN,records:{'copper-0':{score:10,grade:'S',combo:1,accuracy:1},'glass-0':{score:Infinity,grade:'A',combo:0,accuracy:1},oops:{score:1}}});assert.equal(s.offset,200);assert.equal(s.volume,.65);assert.equal(Object.keys(s.records).length,1);});
test('save round trip and denied storage are safe',()=>{let value='';const store={getItem:()=>value,setItem:(_k:string,v:string)=>{value=v;}};const s=defaults();s.offset=25;s.records['after-2']={score:12500,grade:'B',combo:12,accuracy:.75};assert.equal(writeSave(store,s),true);assert.deepEqual(readSave(store),s);assert.equal(writeSave({getItem:()=>null,setItem:()=>{throw Error('denied');}},s),false);});

test('a calibration tap outside the tolerance does not reserve the click',()=>{
 const calibration=new Calibration(10);
 assert.equal(calibration.tap(10.28),false);
 assert.deepEqual(calibration.samples,[]);
 assert.equal(calibration.tap(10.02),true);
 assert.equal(calibration.samples.length,1);
});

test('valid options are restored without a usable score-record collection',()=>{
 for(const records of [undefined,0,'invalid']){
  const save=normalize({version:1,volume:.4,offset:20,lead:2.2,reduced:true,records});
  assert.deepEqual(save,{version:1,volume:.4,offset:20,lead:2.2,reduced:true,records:{}});
 }
});
