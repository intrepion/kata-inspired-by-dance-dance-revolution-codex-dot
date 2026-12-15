import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/engine.js';
test('a head 45 ms late earns perfect and repeated input cannot score twice', () => {
 const e = new Engine([{id:0,lane:0,time:1}]);
 e.press(0,1.045); e.press(0,1.045);
 assert.equal(e.score,1000); assert.equal(e.combo,1);
});

test('judgment boundaries and late misses are explicit',()=>{
 for(const [delta,points]of [[.045,1000],[.046,750],[.09,750],[.091,400],[.14,400]] as const){const e=new Engine([{id:0,lane:0,time:1}]);e.press(0,1+delta);assert.equal(e.score,points);}
 const e=new Engine([{id:0,lane:0,time:1}]);e.update(1.141);assert.equal(e.counts.MISS,1);assert.equal(e.energy,92);
});
test('ghost input and same-lane repeats do not steal later notes',()=>{const e=new Engine([{id:0,lane:0,time:1},{id:1,lane:0,time:2}]);e.press(1,1);assert.equal(e.score,0);e.press(0,1);e.press(0,2);assert.equal(e.score,1000);e.release(0,2);e.press(0,2);assert.equal(e.score,2000);});
test('chord judges both lanes separately and reaches combo two',()=>{const e=new Engine([{id:0,lane:0,time:1},{id:1,lane:3,time:1}]);e.press(0,1);e.press(3,1.08);assert.equal(e.score,1750);assert.equal(e.combo,2);});
test('hold success, early release, and missed head resolve exactly once',()=>{
 const note={id:0,lane:0 as const,time:1,end:2};const success=new Engine([note]);success.press(0,1);success.release(0,1.91);success.update(3);assert.equal(success.score,2000);assert.equal(success.counts.HOLD,1);
 const broken=new Engine([note]);broken.press(0,1);broken.release(0,1.8);broken.update(3);assert.equal(broken.score,1000);assert.equal(broken.counts.BREAK,1);assert.equal(broken.combo,0);
 const missed=new Engine([note]);missed.update(3);assert.equal(missed.score,0);assert.equal(missed.counts.MISS,1);assert.equal(missed.counts.BREAK,1);
});
test('auto-completed tails and pause clearing cannot double-score',()=>{const e=new Engine([{id:0,lane:2,time:1,end:2}]);e.press(2,1);e.update(2);e.release(2,2.1);assert.equal(e.score,2000);assert.equal(e.maximum,2000);assert.equal(e.grade,'S');const p=new Engine([{id:0,lane:2,time:1,end:2}]);p.press(2,1);p.clearHeld(1.4);assert.equal(p.counts.BREAK,1);assert.equal(p.down.size,0);});
test('energy failure freezes scoring and grade',()=>{const e=new Engine(Array.from({length:20},(_,id)=>({id,lane:0 as const,time:id})));e.update(30);const score=e.score;e.press(0,30);assert.equal(e.failed,true);assert.equal(e.grade,'F');assert.equal(e.score,score);});
test('releasing an active hold after failure cannot revive energy or award points',()=>{const e=new Engine([{id:0,lane:1,time:0,end:20},...Array.from({length:13},(_,i)=>({id:i+1,lane:0 as const,time:i+1}))]);e.press(1,0);e.update(14);assert.equal(e.failed,true);const score=e.score;e.release(1,20);assert.equal(e.score,score);assert.equal(e.energy,0);});
test('early boundaries mirror late judgment windows and cannot be hit outside the window',()=>{for(const [delta,points]of [[-.045,1000],[-.09,750],[-.14,400],[-.141,0]]as const){const e=new Engine([{id:0,lane:0,time:1}]);e.press(0,1+delta);assert.equal(e.score,points);}});
test('a held lane and a different head coexist without stealing the tail',()=>{const e=new Engine([{id:0,lane:0,time:1,end:2},{id:1,lane:3,time:1.5}]);e.press(0,1);e.press(3,1.5);e.release(3,1.6);e.release(0,2);assert.equal(e.score,3000);assert.equal(e.counts.HOLD,1);});

test('grade bands measure judged notes and do not divide by zero on an empty chart',()=>{
 for(const {offset,accuracy,grade} of [
  {offset:.08,accuracy:.875,grade:'A'},
  {offset:.12,accuracy:.7,grade:'B'},
  {offset:undefined,accuracy:.5,grade:'C'},
 ]){
  const e=new Engine([{id:1,lane:0,time:1},{id:2,lane:1,time:2}]);
  e.press(0,1);
  if(offset!==undefined)e.press(1,2+offset);
  e.update(3);
  assert.equal(e.accuracy,accuracy);
  assert.equal(e.grade,grade);
 }
 const rough=new Engine([{id:1,lane:0,time:1}]);rough.press(0,1.12);
 assert.equal(rough.accuracy,.4);assert.equal(rough.grade,'D');
 const empty=new Engine([]);assert.equal(empty.maximum,0);assert.equal(empty.accuracy,0);assert.equal(empty.grade,'D');
});

test('a late press that exhausts energy while catching up cannot hit the next note',()=>{
 const expired=Array.from({length:13},(_,id)=>({id,lane:1 as const,time:id}));
 const e=new Engine([...expired,{id:13,lane:0,time:14}]);
 e.press(0,14);
 assert.equal(e.failed,true);
 assert.equal(e.score,0);
 assert.equal(e.counts.MISS,13);
 assert.equal(e.counts.PERFECT,0);
 assert.equal(e.down.size,0);
});
