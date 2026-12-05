const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const core=require('../../assets/telemetry-core.js'),source=fs.readFileSync(path.join(__dirname,'../../assets/telemetry.js'),'utf8');
function setup(responses){
 const elements=new Map(),requests=[];const get=id=>{if(!elements.has(id))elements.set(id,{value:'',disabled:false,textContent:'',handlers:{},addEventListener(type,f){this.handlers[type]=f},setAttribute(){}});return elements.get(id)};
 const context={window:{PikasTelemetry:core,addEventListener(){}},document:{getElementById:get,dispatchEvent(){}},Event:class{},AbortController,Date,Number,Math,Blob,URL,encodeURIComponent,setTimeout:()=>1,clearTimeout(){},fetch:async(url,opts)=>{requests.push({url,opts});return responses.shift()}};
 vm.runInNewContext(source,context);
 Object.entries({'iot-password':'TEST_ONLY_NOT_A_SECRET','iot-email':'viewer@example.invalid','iot-api-key':'TEST_ONLY_PUBLIC_API_KEY','iot-device':'device1','iot-db-url':'https://demo.firebaseio.com'}).forEach(([k,v])=>get(k).value=v);
 return{get,requests,submit:()=>get('iot-connect-form').handlers.submit({preventDefault(){}})};
}
const record={schemaVersion:1,device_uid:'device1',session_id:'demo1',seq:1,timestamp_ms:Date.now(),capture_uptime_ms:10,source:'physical_uncalibrated',calibrated:false,calibration_id:'',rms_inside:.2,rms_outside:.4,sample_count:2048,sample_rate_hz:16000,paired_window:true,clipped_inside:false,clipped_outside:false};
const ok=value=>({ok:true,json:async()=>value});
test('mock cloud login reads authorized device and labels physical data uncalibrated',async()=>{const h=setup([ok({idToken:'MOCK_ID_TOKEN',expiresIn:'3600'}),ok(record)]);await h.submit();assert.match(h.get('iot-mode').textContent,/kalibrasyonsuz/);assert.equal(h.get('iot-ratio').textContent,'0,500');assert.equal(h.get('iot-password').value,'');assert.match(h.requests[1].url,/\/devices\/device1\/latest.json\?auth=MOCK_ID_TOKEN$/);h.get('iot-stop').handlers.click();assert.match(h.get('iot-mode').textContent,/Kalibrasyonsuz · durduruldu/)});
test('mock permission denial stops polling without claiming connected',async()=>{const h=setup([ok({idToken:'MOCK_ID_TOKEN'}),{ok:false,status:401}]);await h.submit();assert.match(h.get('iot-status').textContent,/reddedildi/);assert.equal(h.get('iot-stop').disabled,true)});
test('mock stale record is not plotted or exported',async()=>{const h=setup([ok({idToken:'MOCK_ID_TOKEN'}),ok({...record,timestamp_ms:Date.now()-60000})]);await h.submit();assert.match(h.get('iot-mode').textContent,/Eski kayıt/);assert.equal(h.get('iot-export').disabled,true);assert.equal(h.get('iot-ratio').textContent,'—')});
