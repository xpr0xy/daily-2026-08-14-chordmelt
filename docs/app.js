const RATE=48000;
const NOTE_INDEX={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
const state={note:'F',decay:1.2,spread:38,scorch:24};
const $=s=>document.querySelector(s);
let context=null,source=null,isPlaying=false;

function frequency(note){return 32.7032*2**(NOTE_INDEX[note]/12)}
function synthSamples(custom=state){
  const length=Math.ceil((custom.decay+0.18)*RATE),left=new Float32Array(length),right=new Float32Array(length);
  const intervals=[0,3,7,10,14],base=frequency(custom.note),width=custom.spread/100,drive=1+custom.scorch/13;
  let seed=0x51ac0d;
  for(let i=0;i<length;i++){
    const t=i/RATE,attack=Math.min(1,t/.006),env=attack*Math.exp(-t*(4.5/custom.decay));
    let l=0,r=0;
    for(let v=0;v<intervals.length;v++){
      const f=base*2**(intervals[v]/12),phase=v*.73;
      const core=Math.sin(Math.PI*2*f*t+phase)+.24*Math.sin(Math.PI*4*f*t+phase*.4);
      const drift=Math.sin(Math.PI*2*(f*(1+(v-2)*.0018*width))*t+phase);
      const pan=(v-2)/2*width;
      l+=(core*(1-pan)+drift*.32)*env/(intervals.length*1.3);
      r+=(core*(1+pan)+drift*.32)*env/(intervals.length*1.3);
    }
    seed=(seed*1664525+1013904223)>>>0;
    const dust=((seed/4294967296)*2-1)*.018*Math.exp(-t*17)*(custom.scorch/100);
    const shape=x=>Math.tanh(x*drive)/Math.tanh(drive);
    left[i]=shape(l+dust);right[i]=shape(r-dust);
  }
  let peak=0;for(let i=0;i<length;i++)peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
  const gain=.92/Math.max(.001,peak);for(let i=0;i<length;i++){left[i]*=gain;right[i]*=gain}
  return {left,right,length,duration:length/RATE};
}
function wavBytes(audio){
  const bytes=new ArrayBuffer(44+audio.length*4),v=new DataView(bytes),text=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  text(0,'RIFF');v.setUint32(4,36+audio.length*4,true);text(8,'WAVE');text(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,RATE,true);v.setUint32(28,RATE*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,audio.length*4,true);
  let o=44;for(let i=0;i<audio.length;i++){v.setInt16(o,Math.max(-32768,Math.min(32767,Math.round(audio.left[i]*32767))),true);v.setInt16(o+2,Math.max(-32768,Math.min(32767,Math.round(audio.right[i]*32767))),true);o+=4}return new Uint8Array(bytes);
}
function draw(){
  const c=$('#scope'),ctx=c.getContext('2d'),a=synthSamples(),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#111116';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#242329';ctx.lineWidth=1;for(let y=60;y<h;y+=60){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
  const channels=[[a.left,'#ddff3e',h*.37],[a.right,'#ed4b27',h*.63]];
  for(const [data,color,cy] of channels){ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();for(let x=0;x<w;x++){const start=Math.floor(x/w*data.length),end=Math.floor((x+1)/w*data.length);let peak=0;for(let i=start;i<end;i++)if(Math.abs(data[i])>Math.abs(peak))peak=data[i];const y=cy+peak*h*.25;x?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
}
async function play(){
  if(source){try{source.stop()}catch{}source=null}
  context ||= new AudioContext();await context.resume();const a=synthSamples(),buffer=context.createBuffer(2,a.length,RATE);buffer.copyToChannel(a.left,0);buffer.copyToChannel(a.right,1);source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);source.onended=()=>{isPlaying=false;$('.strike').classList.remove('playing');$('#status').textContent=`ready · ${state.note} minor 9`};source.start();isPlaying=true;$('.strike').style.setProperty('--duration',`${a.duration}s`);$('.strike').classList.remove('playing');void $('.strike').offsetWidth;$('.strike').classList.add('playing');$('#status').textContent=`playing · ${a.duration.toFixed(2)} seconds`;
}
function download(){const a=synthSamples(),bytes=wavBytes(a),blob=new Blob([bytes],{type:'audio/wav'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`chordmelt-${state.note.replace('#','s')}-minor9.wav`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#status').textContent=`cut complete · ${(bytes.length/1024).toFixed(0)} kB stereo WAV`}
function update(){state.decay=Number($('#decay').value);state.spread=Number($('#spread').value);state.scorch=Number($('#scorch').value);$('#decay-out').value=`${state.decay.toFixed(2)} s`;$('#spread-out').value=`${state.spread}%`;$('#scorch-out').value=`${state.scorch}%`;draw()}
document.querySelectorAll('input').forEach(x=>x.addEventListener('input',update));document.querySelectorAll('[data-note]').forEach(b=>b.addEventListener('click',()=>{state.note=b.dataset.note;document.querySelectorAll('[data-note]').forEach(k=>k.classList.toggle('active',k===b));$('#note-readout').textContent=`${state.note}1`;$('#status').textContent=`ready · ${state.note} minor 9`;draw()}));$('#strike').addEventListener('click',play);$('#play').addEventListener('click',play);$('#export').addEventListener('click',download);addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();play()}});draw();
window.__chordmelt={state:()=>({...state}),synthSamples,wavBytes,play,get isPlaying(){return isPlaying},get audioState(){return context?.state||'none'}};
