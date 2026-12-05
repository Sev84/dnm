import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
props={
'schemaVersion':{'const':1},'device_uid':{'type':'string','minLength':1,'maxLength':128},
'session_id':{'type':'string','pattern':'^[A-Za-z0-9_-]{1,64}$'},'seq':{'type':'integer','minimum':1},
 'timestamp_ms':{'type':'integer','minimum':0},'capture_uptime_ms':{'type':'integer','minimum':0},
 'source':{'enum':['simulation','physical_uncalibrated']},'calibrated':{'const':False},'calibration_id':{'const':''},
 'rms_inside':{'type':'number','minimum':0,'maximum':1},'rms_outside':{'type':'number','minimum':0,'maximum':1},
 'sample_count':{'type':'integer','enum':[0,2048]},'sample_rate_hz':{'type':'integer','enum':[0,16000]},
 'paired_window':{'type':'boolean'},'clipped_inside':{'type':'boolean'},'clipped_outside':{'type':'boolean'}}
schema={'$schema':'https://json-schema.org/draft/2020-12/schema','$id':'https://pikas.local/telemetry-r01.schema.json',
 'title':'PIKAS R01 telemetry, no SPL','type':'object','properties':props,'required':list(props),'additionalProperties':False,
 'allOf':[{'if':{'properties':{'source':{'const':'simulation'}}},'then':{'properties':{'sample_count':{'const':0},'sample_rate_hz':{'const':0},'paired_window':{'const':False},'clipped_inside':{'const':False},'clipped_outside':{'const':False}}},'else':{'properties':{'sample_count':{'const':2048},'sample_rate_hz':{'const':16000},'paired_window':{'const':True}}}}]}
(root/'firebase/telemetry.schema.json').write_text(json.dumps(schema,indent=2))
example={'schemaVersion':1,'device_uid':'EXAMPLE_DEVICE_UID','session_id':'example-not-a-measurement','seq':1,'timestamp_ms':0,'capture_uptime_ms':2000,'source':'simulation','calibrated':False,'calibration_id':'','rms_inside':0.25,'rms_outside':0.7,'sample_count':0,'sample_rate_hz':0,'paired_window':False,'clipped_inside':False,'clipped_outside':False}
(root/'firebase/example-simulation.json').write_text(json.dumps(example,indent=2))
example.update(source='physical_uncalibrated',sample_count=2048,sample_rate_hz=16000,paired_window=True)
(root/'firebase/example-physical-FIXTURE-NOT-MEASURED.json').write_text(json.dumps(example,indent=2))
write="auth != null && auth.uid === $uid && root.child('registry').child($uid).child('enabled').val() === true && newData.exists()"
fields={
'schemaVersion':"newData.val() === 1",'device_uid':"newData.isString() && newData.val() === $uid",
'session_id':"newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{1,64}$/)",
'seq':"newData.isNumber() && newData.val() >= 1 && newData.val() % 1 === 0",
'timestamp_ms':"newData.isNumber() && newData.val() > 1700000000000 && newData.val() <= now + 1000",
'capture_uptime_ms':"newData.isNumber() && newData.val() >= 0 && newData.val() % 1 === 0",
'source':"newData.val() === 'simulation' || newData.val() === 'physical_uncalibrated'",
'calibrated':"newData.val() === false",'calibration_id':"newData.val() === ''",
'rms_inside':"newData.isNumber() && newData.val() >= 0 && newData.val() <= 1",
'rms_outside':"newData.isNumber() && newData.val() >= 0 && newData.val() <= 1",
'sample_count':"newData.val() === 0 || newData.val() === 2048",'sample_rate_hz':"newData.val() === 0 || newData.val() === 16000",
'paired_window':"newData.isBoolean()",'clipped_inside':"newData.isBoolean()",'clipped_outside':"newData.isBoolean()"}
validate="newData.hasChildren("+json.dumps(list(props))+") && ((newData.child('source').val() === 'simulation' && newData.child('sample_count').val() === 0 && newData.child('sample_rate_hz').val() === 0 && newData.child('paired_window').val() === false && newData.child('clipped_inside').val() === false && newData.child('clipped_outside').val() === false) || (newData.child('source').val() === 'physical_uncalibrated' && newData.child('sample_count').val() === 2048 && newData.child('sample_rate_hz').val() === 16000 && newData.child('paired_window').val() === true))"
def node(history=False):
 n={'.write':write+(" && !data.exists()" if history else ''),'.validate':validate+(" && newData.child('session_id').val() === $session" if history else '')}
 n.update({k:{'.validate':v} for k,v in fields.items()});n['$other']={'.validate':False};return n
rules={'rules':{'.read':False,'.write':False,'devices':{'$uid':{'.read':"auth != null && (auth.uid === $uid || root.child('readers').child($uid).child(auth.uid).val() === true)",'latest':node(),'sessions':{'$session':{'samples':{'$seq':node(True)}}}}}}}
(root/'firebase/database.rules.json').write_text(json.dumps(rules,indent=2))
