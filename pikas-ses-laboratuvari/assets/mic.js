(() => {
  'use strict';
  const N = 4096;
  const DEMO_RATE = 48000;
  const labels = {mic:'Canlı mikrofon', single:'Örnek · tek ton', dual:'Örnek · çift ton'};
  const fmt = (v, digits = 0) => v.toLocaleString('tr-TR',{maximumFractionDigits:digits});
  const floorDb = -100;

  function spectrumPeaks(db, wave, sampleRate) {
    // Remove the DC component from the RMS gate. Keep levels in the device's
    // digital scale; this is not a calibrated sound-pressure measurement.
    let average = 0, energy = 0;
    for (const x of wave) {average += x; energy += x*x;}
    const rms = Math.sqrt(Math.max(0,energy/wave.length-(average/wave.length)**2));
    const step = sampleRate / (db.length*2);
    const first = Math.max(2,Math.ceil(30/step));
    const middle = Array.from(db.subarray(first),v=>Math.max(floorDb,Number.isFinite(v)?v:floorDb)).sort((a,b)=>a-b);
    const noise = middle[Math.floor(middle.length/2)] ?? floorDb;
    if (rms < 0.002) return {rms, noise, peaks:[], state:'quiet'};
    const candidates = [];
    for (let i=first;i<db.length-2;i++) {
      const level = db[i];
      if (!Number.isFinite(level) || level < Math.max(-76,noise+16) || level<db[i-1] || level<=db[i+1]) continue;
      // A tonal peak rises above both nearby flanks. A narrow search also
      // suppresses distant side lobes without treating nearby bins as tones.
      const flank = offset => {
        const values = [];
        for(let d=4;d<=9;d++){
          const v=db[i+offset*d];
          if (v!==undefined) values.push(Number.isFinite(v)?Math.max(v,floorDb):floorDb);
        }
        values.sort((a,b)=>a-b);
        return values.length ? values[Math.floor(values.length/2)] : NaN;
      };
      const flanks=[flank(-1),flank(1)].filter(Number.isFinite);
      if (!flanks.length || level - Math.max(...flanks) < 12) continue;
      const left=db[i-1],right=db[i+1], bend=left-2*level+right;
      const offset = Number.isFinite(bend) && bend<0 ? Math.max(-.5,Math.min(.5,(left-right)/(2*bend))) : 0;
      candidates.push({hz:(i+offset)*step,level});
    }
    candidates.sort((a,b)=>b.level-a.level);
    const peaks=[];
    for(const candidate of candidates){
      if (peaks.length && (peaks[0].level-candidate.level>26 || Math.abs(peaks[0].hz-candidate.hz)<5*step)) continue;
      peaks.push(candidate);
      if(peaks.length===2) break;
    }
    return {rms, noise, peaks,state:peaks.length?'peaks':'no-tone'};
  }

  // Offline teaching examples use the same FFT size and a Blackman window.
  // No audio output or microphone permission is needed for these examples.
  function demoSpectrum(wave) {
    const n=wave.length,re=new Float64Array(n),im=new Float64Array(n);
    for(let i=0,j=0;i<n;i++){
      const phase=2*Math.PI*i/n;
      re[j]=wave[i]*(.42-.5*Math.cos(phase)+.08*Math.cos(2*phase));
      let bit=n>>1;
      for(;bit && j&bit;bit>>=1) j^=bit;
      j^=bit;
    }
    for(let width=2;width<=n;width*=2) {
      const half=width/2;
      for(let k=0;k<half;k++){
        const a=-2*Math.PI*k/width,co=Math.cos(a),si=Math.sin(a);
        for(let i=k;i<n;i+=width){
          const j=i+half,tr=co*re[j]-si*im[j],ti=si*re[j]+co*im[j];
          re[j]=re[i]-tr; im[j]=im[i]-ti; re[i]+=tr; im[i]+=ti;
        }
      }
    }
    return Float32Array.from(re.subarray(0,n/2),(_,i)=>20*Math.log10(Math.max(1e-12,Math.hypot(re[i],im[i])/n)));
  }

  function demoWave(mode) {
    return Float32Array.from({length:N},(_,i)=>{
      const t=2*Math.PI*i/DEMO_RATE;
      return .48*Math.sin(440*t)+(mode==='dual'?.29*Math.sin(660*t):0);
    });
  }

  function plot(canvas,kind,frame) {
    const rect=canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const w=Math.round(rect.width),h=Math.round(rect.height),dpr=Math.min(2,window.devicePixelRatio||1);
    const targetW=Math.round(w*dpr),targetH=Math.round(h*dpr);
    if(canvas.width!==targetW||canvas.height!==targetH){canvas.width=targetW;canvas.height=targetH;}
    const ctx=canvas.getContext('2d');
    if(!ctx) return;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#f8fafb';ctx.fillRect(0,0,w,h);
    ctx.font=(w<360?'10':'11')+'px system-ui,sans-serif';
    const l=46,r=w-15,top=23,bottom=h-29,pw=r-l,ph=bottom-top;
    const spec = kind==='spectrum', rate=frame?.rate||DEMO_RATE;
    const xMax=rate/2;
    const xx = v => spec ? l+pw*(Math.log(v/30)/Math.log(xMax/30)) : l+pw*v/20;
    const yy = v => spec ? top+ph*(0-v)/100 : top+ph*(1-v)/2;
    ctx.fillStyle='#314855';ctx.textAlign='left';ctx.fillText(spec?'Düzey (dBFS)':'Bağıl genlik',5,14);
    const yt=spec?[0,-50,-100]:[1,0,-1];
    for(const v of yt){
      const y=yy(v);ctx.beginPath();ctx.strokeStyle='#cad5db';ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke();
      ctx.fillStyle='#344752';ctx.textAlign='right';ctx.fillText(String(v).replace('-','−'),l-6,y+3);
    }
    const xt=spec?(w<450?[30,100,1000,10000,xMax]:[30,100,300,1000,3000,10000,xMax]):[0,5,10,15,20];
    const ticks=xt.filter((v,i)=> (!spec||v<=xMax) && xt.indexOf(v)===i).sort((a,b)=>a-b);
    let previous=-Infinity;
    for(const value of ticks){
      const x=xx(value);if (x-previous<33 && value!==ticks.at(-1)) continue;
      if(value!==ticks.at(-1)&&xx(ticks.at(-1))-x<42) continue;
      const label=spec?value>=1000?fmt(value/1000,2)+'k':fmt(value):fmt(value);
      ctx.fillStyle='#344752';ctx.textAlign='center';ctx.fillText(label,x,bottom+12);previous=x;
    }
    ctx.textAlign='right';ctx.fillText(spec?'Frekans (Hz, logaritmik)':'Zaman (ms)',r,h-3);
    if(!frame)return;
    ctx.save();ctx.beginPath();ctx.rect(l,top,pw,ph);ctx.clip();ctx.strokeStyle=spec?'#973d19':'#17676e';ctx.lineWidth=1.6;ctx.beginPath();
    if(spec){
      // Maximum per screen column preserves narrow FFT peaks on mobile displays.
      const cols=new Float32Array(Math.max(1,Math.ceil(pw))).fill(floorDb);
      const step=rate/(2*frame.db.length);
      for(let i=Math.ceil(30/step);i<frame.db.length;i++){
        const col=Math.min(cols.length-1,Math.max(0,Math.floor(xx(i*step)-l)));
        cols[col]=Math.max(cols[col],Math.min(0,frame.db[i]));
      }
      let started=false;
      for(let x=0;x<cols.length;x++){
        if(cols[x]===floorDb) continue;
        if(!started){ctx.moveTo(l+x,yy(cols[x]));started=true;} else ctx.lineTo(l+x,yy(cols[x]));
      }
    }else{
      const count=Math.min(frame.wave.length,Math.floor(.020*rate)+1);
      for(let i=0;i<count;i++){const x=xx(i/rate*1000),y=yy(frame.wave[i]);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
    }
    ctx.stroke();ctx.restore();
  }

  function mount(root) {
    if (root.dataset.micMounted) return;
    root.dataset.micMounted='true';
    const get=sel=>root.querySelector(sel);
    const status=get('[data-mic-status]'),source=get('[data-mic-source]'),metric=get('[data-mic-metrics]');
    const peaks=[get('[data-mic-peak]'),get('[data-mic-second]')];
    const stopBtn=get('[data-mic-action="stop"]'),micBtn=get('[data-mic-action="mic"]');
    const wavePlot=get('[data-mic-wave]'),specPlot=get('[data-mic-spectrum]');
    let generation=0, session=null, frame=null, animation=0, note='', lastUi=0;
    const say=msg=>{if(note!==msg){status.textContent=msg;note=msg;}};
    const redraw=()=>{plot(wavePlot,'wave',frame);plot(specPlot,'spectrum',frame);};
    function release(s) {
      if(!s || s.disposed) return;
      s.disposed=true;
      if(s.stream) for(const track of s.stream.getTracks()) track.stop();
      if(s.input) {try{s.input.disconnect();}catch { /* already disconnected */ }}
      if(s.ctx && s.ctx.state!=='closed') s.ctx.close().catch(()=>{});
    }
    function stop(message='Analiz durduruldu. Mikrofon kapalı.') {
      generation++;cancelAnimationFrame(animation);release(session);session=null;frame=null;
      peaks.forEach(p=>p.textContent='—');source.textContent='Seçilmedi';stopBtn.disabled=true;micBtn.disabled=false;
      metric.textContent='Seçilen kaynağın örnekleme hızı ve FFT çözünürlüğü burada görünür.';
      say(message);redraw();
    }
    function showReadout(s,result,visiblePeaks) {
      peaks.forEach((node,i)=>node.textContent=visiblePeaks[i]?fmt(Math.round(visiblePeaks[i].hz))+' Hz':'—');
      const state=result.state==='quiet'?'Ses düzeyi düşük.':visiblePeaks.length?'Frekans tepeleri gösteriliyor.':'Kararlı bir frekans tepesi seçilemedi.';
      say((s.mode==='mic'?'Canlı mikrofon açık. ':'Sayısal örnek. ')+state);
      metric.textContent='Örnekleme '+fmt(frame.rate)+' Hz · FFT '+fmt(N)+' nokta · Frekans aralığı '+fmt(frame.rate/N,1)+' Hz/bin · Spektral taban '+(result.noise<=floorDb?'≤ ':'')+fmt(Math.round(result.noise))+' dBFS.';
    }
    function demo(mode) {
      stop();const s={mode};session=s;const wave=demoWave(mode),db=demoSpectrum(wave);
      frame={rate:DEMO_RATE,wave,db};const result=spectrumPeaks(db,wave,DEMO_RATE);
      source.textContent=labels[mode];stopBtn.disabled=false;showReadout(s,result,result.peaks);redraw();
    }
    function messageFor(error) {
      if(error?.name==='NotAllowedError'||error?.name==='SecurityError') return 'Mikrofon izni verilmedi. Tarayıcıdaki mikrofon iznini değiştirebilir veya örnek tonları seçebilirsin.';
      if(error?.name==='NotFoundError') return 'Mikrofon bulunamadı. Örnek tonlarla devam edebilirsin.';
      if(error?.name==='NotReadableError') return 'Mikrofon açılamadı. Aygıtı kullanan uygulamaları kontrol et veya örnek tonları seç.';
      return 'Canlı analiz başlatılamadı. Yeniden deneyebilir veya örnek tonları seçebilirsin.';
    }
    function openMicrophone(event) {
      if(!event.isTrusted) return;
      stop();
      const audioConstructor=window.AudioContext||window.webkitAudioContext;
      if(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !audioConstructor){
        say('Bu sayfada mikrofona erişilemiyor. HTTPS üzerinden veya izinli bir tarayıcı sekmesinde açabilir, örnek tonları burada kullanabilirsin.');return;
      }
      const token=generation,s={mode:'mic',lastHz:[],stableFrames:[],counted:false,disposed:false};session=s;
      micBtn.disabled=true;stopBtn.disabled=false;source.textContent='Mikrofon izni bekleniyor';say('Mikrofon izni bekleniyor. İstediğin zaman Durdur düğmesine basabilirsin.');
      const active=()=>session===s && generation===token && !document.hidden;
      try {
        s.ctx=new audioConstructor();
        // Start both tasks inside the original click gesture (including on iOS).
        const resume=s.ctx.resume();
        const inputPromise=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false},video:false}).then(stream=>{
          if(!active()){for(const track of stream.getTracks())track.stop();return null;}
          s.stream=stream;
          const ended=()=>{if(active())stop('Mikrofon bağlantısı sona erdi. Tekrar başlatabilirsin.');};
          for(const track of stream.getAudioTracks())track.addEventListener('ended',ended,{once:true});
          return stream;
        });
        Promise.all([resume,inputPromise]).then(([,stream])=>{
          if(!active()||!stream)return;
          if(!stream.getAudioTracks().some(t=>t.readyState==='live')){stop('Mikrofon bağlantısı sona erdi. Tekrar başlatabilirsin.');return;}
          s.input=s.ctx.createMediaStreamSource(stream);s.analyser=s.ctx.createAnalyser();
          s.analyser.fftSize=N;s.analyser.smoothingTimeConstant=0;
          s.input.connect(s.analyser); // No destination: never replay the microphone.
          frame={rate:s.ctx.sampleRate,wave:new Float32Array(N),db:new Float32Array(N/2)};
          const onState=()=>{
            if(active() && (s.ctx.state==='interrupted'||s.ctx.state==='suspended'||s.ctx.state==='closed'))stop('Ses işleme kesildi. Yeniden başlatabilirsin.');
          };
          s.ctx.addEventListener('statechange',onState);
          source.textContent=labels.mic;say('Canlı mikrofon açık. Kararlı bir ton bekleniyor.');
          lastUi=0;
          function tick(now) {
            if(!active()) return;
            if(now-lastUi>=110) {
              s.analyser.getFloatTimeDomainData(frame.wave);s.analyser.getFloatFrequencyData(frame.db);
              const result=spectrumPeaks(frame.db,frame.wave,frame.rate), step=frame.rate/N;
              // Show a peak only after recurring at a compatible frequency in
              // three successive observations. Short noise spikes disappear.
              const counts=result.peaks.map(p=>{
                const j=s.lastHz.findIndex(hz=>Math.abs(hz-p.hz)<Math.max(2*step,.015*p.hz));
                return j>=0 ? (s.stableFrames[j]||0)+1 : 1;
              });
              s.lastHz=result.peaks.map(p=>p.hz);s.stableFrames=counts;
              const stable=result.peaks.filter((_,i)=>counts[i]>=3);
              showReadout(s,result,stable);redraw();lastUi=now;
              if(stable.length && !s.counted){s.counted=true;document.dispatchEvent(new Event('pikas:mic-analysis'));}
            }
            animation=requestAnimationFrame(tick);
          }
          animation=requestAnimationFrame(tick);
        }).catch(error=>{if(active())stop(messageFor(error));});
      }catch(error){if(active())stop(messageFor(error));}
    }
    micBtn.addEventListener('click',openMicrophone);
    for(const mode of ['single','dual'])get('[data-mic-action="'+mode+'"]').addEventListener('click',()=>demo(mode));
    stopBtn.addEventListener('click',()=>stop());
    document.addEventListener('visibilitychange',()=>{if(document.hidden && session)stop('Sekme arka plana alındı. Analiz durduruldu.');});
    window.addEventListener('pagehide',()=>{if(session)stop();});
    if(window.ResizeObserver)new ResizeObserver(redraw).observe(root);else window.addEventListener('resize',redraw);
    redraw();
  }

  if(typeof module!=='undefined' && module.exports)module.exports={demoSpectrum,demoWave,spectrumPeaks,N};
  if(typeof document!=='undefined'){
    const init=()=>document.querySelectorAll('[data-pikas-mic]').forEach(mount);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  }
})();
