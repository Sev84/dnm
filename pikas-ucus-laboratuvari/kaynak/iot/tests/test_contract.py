import copy,json
from pathlib import Path
from jsonschema import Draft202012Validator,ValidationError
root=Path(__file__).resolve().parents[1]
v=Draft202012Validator(json.loads((root/'firebase/telemetry.schema.json').read_text()))
a=json.loads((root/'firebase/example-simulation.json').read_text());b=json.loads((root/'firebase/example-physical-FIXTURE-NOT-MEASURED.json').read_text())
v.validate(a);v.validate(b)
invalid=[dict(a,source='calibrated'),dict(a,calibrated=True),dict(a,sample_count=2048),dict(a,paired_window=True),dict(a,rms_inside=-.1),dict(a,db_spl=80),dict(a,audio='voice'),dict(b,sample_rate_hz=44100),dict(a,clipped_inside=True)]
for x in invalid:
 try:v.validate(x)
 except ValidationError:continue
 raise AssertionError(x)
d=json.loads((root/'wokwi/diagram.json').read_text()); ids={p['id'] for p in d['parts']}
for a,b,color,route in d['connections']:
 for pin in (a,b):assert pin.startswith('$') or pin.split(':')[0] in ids
 assert isinstance(route,list)
print('PASS: two schema fixtures, nine rejected invalid payloads, diagram references/routing arrays')
