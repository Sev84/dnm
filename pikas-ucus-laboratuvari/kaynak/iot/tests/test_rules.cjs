// Install @firebase/rules-unit-testing@3.0.4 + firebase@10.14.1 locally for this test.
for (const k of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy']) delete process.env[k];
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,set,get,update,remove}=require('firebase/database');
const fs=require('fs'); const path=require('path');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const env=await initializeTestEnvironment({projectId:'demo-pikas-r01',database:{host:'127.0.0.1',port:9000,rules:fs.readFileSync(path.join(root,'firebase/database.rules.json'),'utf8')}});
 try{
  console.log('Emulator connected; clearing fixture database'); await env.clearDatabase();
  console.log('Seeding admin fixture'); await env.withSecurityRulesDisabled(async c=>{const admin=c.database(); await set(ref(admin,'registry/device-1'),{enabled:true}); await set(ref(admin,'readers/device-1/viewer-1'),true);});
  const d=env.authenticatedContext('device-1').database();const viewer=env.authenticatedContext('viewer-1').database();
  const stranger=env.authenticatedContext('stranger').database();const anon=env.unauthenticatedContext().database();
  const a=JSON.parse(fs.readFileSync(path.join(root,'firebase/example-simulation.json')));a.device_uid='device-1';a.timestamp_ms={'.sv':'timestamp'};
  await assertSucceeds(update(ref(d,'devices/device-1'),{latest:a,['sessions/'+a.session_id+'/samples/00000001']:a}));
  const saved=await assertSucceeds(get(ref(viewer,'devices/device-1/latest')));
  if(typeof saved.val().timestamp_ms!=='number') throw Error('Server timestamp not resolved');
  await assertFails(get(ref(anon,'devices/device-1/latest')));
  await assertFails(get(ref(stranger,'devices/device-1/latest')));
  await assertFails(set(ref(viewer,'devices/device-1/latest'),a));
  await assertFails(set(ref(stranger,'devices/stranger/latest'),{...a,device_uid:'stranger'}));
  await assertFails(set(ref(d,'devices/device-1/latest'),{...a,audio:'forbidden'}));
  await assertFails(set(ref(d,'devices/device-1/latest'),{...a,source:'calibrated',calibrated:true}));
  await assertFails(set(ref(d,'devices/device-1/latest'),{...a,sample_count:2048}));
  await assertFails(set(ref(d,'devices/device-1/sessions/'+a.session_id+'/samples/00000001'),a));
  await assertFails(remove(ref(d,'devices/device-1/latest')));
  await assertFails(set(ref(d,'readers/device-1/stranger'),true));
  const b={...a,source:'physical_uncalibrated',sample_count:2048,sample_rate_hz:16000,paired_window:true};
  await assertSucceeds(set(ref(d,'devices/device-1/latest'),b));
  await assertFails(set(ref(d,'devices/device-1/sessions/wrong-session/samples/00000002'),b));
  console.log('PASS: Firebase emulator rules; allowed device/reader/physical, denied anonymous/stranger/viewer writes/unenrolled/raw audio/calibration/mismatch/history overwrite/deletion/grant escalation/session mismatch');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
