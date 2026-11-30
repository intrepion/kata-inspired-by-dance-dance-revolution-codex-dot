import test from 'node:test';
import assert from 'node:assert/strict';
import {Audio} from '../../src/audio.ts';
import {routes} from '../../src/charts.ts';
test('audio synthesizes stereo PCM, shares the route buffer, and schedules clean countdown and resume',async()=>{
 const trace=[];
 let source, oscillator, buffer;
 const node=()=>({connect(){},disconnect(){trace.push(['disconnect'])},start(...v){ trace.push(['start',...v]); },stop(...v){ trace.push(['stop',...v]); }});
 class Context{
   state='suspended';currentTime=8;sampleRate=8000;destination={};
   async resume(){this.state='running';}
   createGain(){return {...node(),gain:{setTargetAtTime(...a){trace.push(['volume',...a]);},setValueAtTime(...a){trace.push(['gain',...a]);},exponentialRampToValueAtTime(){}}};}
   createBuffer(channels,len,sampleRate){assert.equal(channels,2);assert.equal(sampleRate,this.sampleRate);const samples=Array.from({length:channels},()=>new Float32Array(len));return buffer={samples,getChannelData:n=>samples[n]};}
   createBufferSource(){return source=node();}
   createOscillator(){return oscillator={...node(),frequency:{value:0}};}
 }
 globalThis.AudioContext=Context;
 try{
   const audio=new Audio(); assert.equal(audio.now(),0);
   assert.throws(()=>audio.play(routes[0],0,1),/Activate audio first/);
   audio.click(0);assert.equal(trace.length,0);
   await audio.activate();
   audio.play(routes[0],-2,.5);
   assert.deepEqual(trace.at(-1),['start',10.08,0]);
   assert.equal(audio.epoch,10.08);
   assert.equal(source.buffer,buffer);
   const [left,right]=buffer.samples;
   assert.ok(left.length>10000 && left.some((v,i)=>v!==right[i]));
   assert.ok(left.every(v=>Number.isFinite(v)&&Math.abs(v)<=.8));
   audio.volume(.25);assert.deepEqual(trace.at(-1),['volume',.25,8,.02]);
   audio.click(9);assert.equal(oscillator.frequency.value,1000);
   assert.deepEqual(trace.slice(-2),[['start',9],['stop',9.08]]);
   oscillator.onended();
   const original=buffer;
   audio.stop();assert.ok(trace.some(v=>v.length===1&&v[0]==='stop'));
   audio.play(routes[0],1.25,.3);
   assert.deepEqual(trace.at(-1),['start',8.08,1.25]);
   assert.equal(audio.epoch,6.83);assert.equal(source.buffer,original);
   audio.click(12);const before=trace.length;audio.stop();
   assert.equal(trace.slice(before).filter(x=>x[0]==='stop').length,2);
   audio.context.state='suspended';audio.context.resume=async()=>{};
   await assert.rejects(audio.activate(),/Audio is unavailable/);
 }finally{delete globalThis.AudioContext;}
});
