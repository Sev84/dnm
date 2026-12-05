'use strict';
const N=360, tau=2*Math.PI, refColor='#246e9d', otherColor='#b26b12', sumColor='#087264';
const el=id=>document.getElementById(id);
const f12=x=>(Math.abs(x)<0.5e-12?0:x).toFixed(12);
const label=x=>(Math.abs(x)<0.5e-6?0:x).toLocaleString('tr-TR',{minimumFractionDigits:3,maximumFractionDigits:3});
const wave=(t,phase)=>Math.sin(tau*t+phase*Math.PI/180);
function series(deg){return Array.from({length:N},(_,k)=>{const t=k/N, a=wave(t,0),b=wave(t,deg);return {t,a,b,sum:a+b}})}
function rms(xs){return Math.sqrt(xs.reduce((s,x)=>s+x*x,0)/xs.length)}
function relative(rows){return rms(rows.map(r=>r.sum))/rms(rows.map(r=>r.a))}
function recordText(){const same=series(0),opposite=series(180);return ['k,t_bolu_T,tek,ayni_toplam,karsi_toplam',...same.map((r,k)=>[k,f12(r.t),f12(r.a),f12(r.sum),f12(opposite[k].sum)].join(','))].join('\n')+'\n'}
function customText(deg){return ['k,t_bolu_T,faz_derece,birinci,ikinci,toplam',...series(deg).map((r,k)=>[k,f12(r.t),deg,f12(r.a),f12(r.b),f12(r.sum)].join(','))].join('\n')+'\n'}
function download(name,content){const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function draw(deg){const canvas=el('chart'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=window.devicePixelRatio||1;
canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);const left=39,right=w-15,top=28,bottom=h-38;
const px=t=>left+t*(right-left),py=y=>(top+bottom)/2-y*(bottom-top)/4.6;
ctx.font='12px Arial';ctx.fillStyle='#365853';ctx.textAlign='left';ctx.fillText('Bağıl genlik',left,16);ctx.textAlign='right';ctx.fillText('Normalize zaman  t/T',right,h-1);
for(const y of [-2,-1,0,1,2]){ctx.beginPath();ctx.moveTo(left,py(y));ctx.lineTo(right,py(y));ctx.strokeStyle=y===0?'#96aaa3':'#dae1da';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#365853';ctx.textAlign='right';ctx.fillText(String(y).replace('-','−'),left-8,py(y)+4)}
for(const t of [0,.25,.5,.75,1]){ctx.textAlign='center';ctx.fillText(t.toLocaleString('tr-TR'),px(t),bottom+14)}
function line(fn,color,pattern,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(pattern);ctx.beginPath();for(let k=0;k<=N;k++){const t=k/N,y=py(fn(t));if(k===0)ctx.moveTo(px(t),y);else ctx.lineTo(px(t),y)}ctx.stroke()}
line(t=>wave(t,0)+wave(t,deg),sumColor,[],3.3);line(t=>wave(t,0),refColor,[7,4],1.7);line(t=>wave(t,deg),otherColor,[1.5,4],2);ctx.setLineDash([])}
function render(){const deg=Number(el('phase').value),value=relative(series(deg));el('degree').textContent=deg+'°';el('ratio').textContent=label(value);el('phaseNote').textContent='Cebirsel denetim  '+label(2*Math.abs(Math.cos(deg*Math.PI/360)));
const entries=[['Tek dalga (kontrol)','—',1],['İki dalga, aynı faz','0°',relative(series(0))],['İki dalga, karşı faz','180°',relative(series(180))],['Seçili faz',deg+'°',value]];
el('rows').replaceChildren(...entries.map(entry=>{const tr=document.createElement('tr');entry.forEach((v,i)=>{const td=document.createElement('td');td.textContent=i===2?label(v):v;tr.append(td)});return tr}));document.querySelectorAll('[data-deg]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.deg)===deg)));draw(deg)}
el('phase').addEventListener('input',render);el('presets').addEventListener('click',e=>{const b=e.target.closest('button[data-deg]');if(b){el('phase').value=b.dataset.deg;render()}});
el('current').addEventListener('click',()=>{const deg=Number(el('phase').value);download('PIKAS_Faz_'+deg+'.csv',customText(deg))});window.addEventListener('resize',render);render();
