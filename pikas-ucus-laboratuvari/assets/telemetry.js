(() => {
 'use strict';
 const $=id=>document.getElementById(id), core=window.PikasTelemetry;
 if(!$('iot-demo')||!core)return;
 let records=[],timer=0,epoch=0,controller=null,auth=null,mode='idle',demoSeq=0,session='',started=0,lastKey='';
 const fmt=n=>n.toLocaleString('tr-TR',{minimumFractionDigits:3,maximumFractionDigits:3});
 function status(text){$('iot-status').textContent=text;}
 function clearReadings(){for(const id of ['iot-inside','iot-outside','iot-ratio'])$(id).textContent='—';$('iot-clock').textContent='Henüz örnek yok';$('iot-out-meter').value=0;$('iot-in-meter').value=0;$('iot-out-line').setAttribute('points','');$('iot-in-line').setAttribute('points','');}
 function stop(message='Durduruldu. Son oturum CSV olarak indirilebilir.'){
  epoch++;clearTimeout(timer);timer=0;controller?.abort();controller=null;auth=null;mode='idle';$('iot-password').value='';$('iot-stop').disabled=true;$('iot-connect-button').disabled=false;$('iot-mode').textContent=records.length?(records[records.length-1].source==='simulation'?'Temsili · durduruldu':'Kalibrasyonsuz · durduruldu'):'Durduruldu';status(message);
 }
 function reset(){records=[];lastKey='';clearReadings();$('iot-export').disabled=true;}
 function render(r,transport){
  core.validate(r,auth?.device);
  const identity=r.device_uid+'|'+r.session_id+'|'+r.seq;
  const age=Date.now()-r.timestamp_ms;
  if(age < -30000)throw new Error('Cihaz zamanı gelecekte; saat eşleşmesi doğrulanamadı.');
  if(age > 15000){status('Son kayıt güncel değil ('+Math.floor(age/1000)+' saniye). Ekrandaki son değer canlı ölçüm değildir.');$('iot-mode').textContent='Eski kayıt · '+(r.source==='simulation'?'temsili':'kalibrasyonsuz');return;}
  if(identity===lastKey)return;
  const previous=records[records.length-1];
  if(previous && (previous.source!==r.source || previous.session_id!==r.session_id || previous.device_uid!==r.device_uid))reset();
  lastKey=identity;records.push({...r});if(records.length>1000)records.shift();
  const sim=r.source==='simulation';
  $('iot-mode').textContent=sim?'Temsili veri · gerçek ölçüm değil':'Fiziksel · kalibrasyonsuz';
  $('iot-outside').textContent=fmt(r.rms_outside);$('iot-inside').textContent=fmt(r.rms_inside);
  $('iot-ratio').textContent=r.rms_outside>0?fmt(r.rms_inside/r.rms_outside):'Tanımsız';
  $('iot-out-meter').value=r.rms_outside;$('iot-in-meter').value=r.rms_inside;
  $('iot-clock').textContent=new Date(r.timestamp_ms).toLocaleTimeString('tr-TR')+' · kayıt '+r.seq;
  const tail=records.slice(-40),points=k=>tail.map((v,i)=>(55+i*740/Math.max(tail.length-1,1)).toFixed(1)+','+(190-v[k]*170).toFixed(1)).join(' ');
  $('iot-out-line').setAttribute('points',points('rms_outside'));$('iot-in-line').setAttribute('points',points('rms_inside'));
  $('iot-chart-desc').textContent=(sim?'Temsili kayıtlar. ':'Kalibrasyonsuz fiziksel kayıtlar. ')+'Düşey eksen 0–1 normalize RMS. Yatay eksen son '+tail.length+' kaydın sırası. Dış kanal '+fmt(r.rms_outside)+', iç kanal '+fmt(r.rms_inside)+'.';
  status((sim?'Temsili veri akışı':'Kalibrasyonsuz fiziksel veri')+' · '+transport+' · '+(sim?'Örnekleme yok; sentetik değerler.':r.sample_rate_hz+' Hz, '+r.sample_count+' örnek, eşzamanlı pencere.')+(r.clipped_inside||r.clipped_outside?' KIRPILMA: Bu örnek karşılaştırma için uygun değil.':'')+' CSV: son '+records.length+' kayıt; en çok 1000.');
  $('iot-export').disabled=false;document.dispatchEvent(new Event('pikas:iot-sample'));
 }
 $('iot-demo').addEventListener('click',()=>{
  stop();reset();mode='demo';started=Date.now();session='local-'+started;demoSeq=0;$('iot-stop').disabled=false;
  const token=epoch;
  function tick(){if(token!==epoch)return;const n=demoSeq++;render({schemaVersion:1,device_uid:'local-demo',session_id:session,seq:n,timestamp_ms:Date.now(),capture_uptime_ms:Date.now()-started,source:'simulation',calibrated:false,calibration_id:'',rms_outside:0.45+0.14*Math.sin(n/5),rms_inside:0.22+0.08*Math.sin(n/5+0.2),sample_count:0,sample_rate_hz:0,paired_window:false,clipped_inside:false,clipped_outside:false},'bu tarayıcı');timer=setTimeout(tick,800);}
  tick();
 });
 $('iot-stop').addEventListener('click',()=>stop());
 $('iot-export').addEventListener('click',()=>{
  if(!records.length)return;
  const blob=new Blob(['\uFEFF'+core.csv(records)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='PIKAS_'+(records.every(r=>r.source==='simulation')?'TEMSILI':'KALIBRASYONSUZ')+'_'+new Date().toISOString().replace(/[:.]/g,'-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 async function request(url,options={}){
  controller=new AbortController();const abort=controller,timeout=setTimeout(()=>abort.abort(),10000);
  try{const res=await fetch(url,{...options,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal});if(!res.ok)throw new Error(res.status===401||res.status===403?'Giriş veya okuma yetkisi reddedildi. Hesabı ve readers yetkisini kontrol edin.':'Firebase isteği tamamlanamadı ('+res.status+').');return await res.json();}finally{clearTimeout(timeout);if(controller===abort)controller=null;}
 }
 $('iot-connect-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const password=$('iot-password').value,email=$('iot-email').value.trim(),apiKey=$('iot-api-key').value.trim(),device=$('iot-device').value.trim();
  let database;
  try{database=core.databaseURL($('iot-db-url').value.trim());if(!/^[A-Za-z0-9_-]{1,128}$/.test(device))throw new Error('Cihaz UID biçimi geçersiz.');if(!/^[A-Za-z0-9_-]{15,100}$/.test(apiKey))throw new Error('Firebase Web API Key biçimi geçersiz.');}catch(error){status(error.message);return;}
  stop();reset();const token=epoch;$('iot-connect-button').disabled=true;$('iot-stop').disabled=false;status('İzleyici hesabıyla giriş yapılıyor…');
  try{
   const result=await request('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
   if(token!==epoch)return;
   if(typeof result.idToken!=='string'||!result.idToken)throw new Error('Giriş yanıtı geçersiz.');
   auth={idToken:result.idToken,device,database,expiresAt:Date.now()+Math.min(Number(result.expiresIn)||3600,3300)*1000};mode='cloud';
   async function poll(){
    if(token!==epoch||!auth)return;
    if(Date.now()>=auth.expiresAt){stop('Oturum süresi doldu. Yeniden giriş yapın.');return;}
    try{const r=await request(auth.database+'/devices/'+encodeURIComponent(auth.device)+'/latest.json?auth='+encodeURIComponent(auth.idToken));if(token!==epoch)return;if(r===null){status('Bağlantı kuruldu; bu cihaz henüz kayıt göndermedi.');$('iot-mode').textContent='Bulut · veri bekleniyor';}else render(r,'Firebase');}
    catch(error){if(token!==epoch)return;stop(error.name==='AbortError'?'Bağlantı zaman aşımına uğradı. Yeniden bağlanın.':error.message);return;}
    timer=setTimeout(poll,3000);
   }
   await poll();
  }catch(error){if(token===epoch)stop(error.name==='AbortError'?'Bağlantı zaman aşımına uğradı.':error.message);}
 });
 window.addEventListener('pagehide',()=>stop());
})();
