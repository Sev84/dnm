/* Flat schema shared with ESP32/Wokwi R01. No acoustic calibration is claimed. */
(function(root) {
  'use strict';
  function validate(r, deviceUid) {
    if (!r || typeof r !== 'object' || r.schemaVersion !== 1) throw new Error('Şema sürümü desteklenmiyor.');
    if (!['simulation','physical_uncalibrated'].includes(r.source) || r.calibrated !== false || r.calibration_id !== '') throw new Error('R01 yalnız temsili veya kalibrasyonsuz fiziksel kayıt kabul eder.');
    for (const k of ['device_uid','session_id']) if (typeof r[k] !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(r[k])) throw new Error('Cihaz veya oturum kimliği geçersiz.');
    if (deviceUid && r.device_uid !== deviceUid) throw new Error('Kayıt cihazı seçilen cihazla eşleşmiyor.');
    for (const k of ['seq','timestamp_ms','capture_uptime_ms','sample_count','sample_rate_hz']) if (!Number.isSafeInteger(r[k]) || r[k] < 0) throw new Error('Kayıt zaman/örnek alanı geçersiz.');
    for (const k of ['rms_inside','rms_outside']) if (typeof r[k] !== 'number' || !Number.isFinite(r[k]) || r[k] < 0 || r[k] > 1) throw new Error('RMS aralık dışında.');
    for (const k of ['clipped_inside','clipped_outside','paired_window']) if (typeof r[k] !== 'boolean') throw new Error('Kanal durumu geçersiz.');
    if (r.source === 'simulation' && (r.sample_count !== 0 || r.sample_rate_hz !== 0 || r.paired_window !== false)) throw new Error('Temsili kaydın fiziksel örnek alanları sıfır olmalıdır.');
    if (r.source === 'physical_uncalibrated' && (r.sample_count !== 2048 || r.sample_rate_hz !== 16000 || r.paired_window !== true)) throw new Error('Fiziksel kaydın örnek penceresi R01 ile uyumsuz.');
    return r;
  }
  function databaseURL(value) {
    const u = new URL(value);
    if (u.protocol !== 'https:' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebasedatabase\.app|firebaseio\.com)$/.test(u.hostname) || u.username || u.password || u.port || u.search || u.hash || !['','/'].includes(u.pathname)) throw new Error('Geçerli bir Firebase Realtime Database HTTPS adresi girin.');
    return u.origin;
  }
  const fields=['schemaVersion','device_uid','session_id','seq','timestamp_ms','capture_uptime_ms','source','calibrated','calibration_id','rms_inside','rms_outside','sample_count','sample_rate_hz','paired_window','clipped_inside','clipped_outside'];
  function csv(records) {return fields.join(',')+'\r\n'+records.map(r=>fields.map(k=>'"'+String(r[k]).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
  const api={validate,databaseURL,fields,csv}; if(typeof module !== 'undefined') module.exports=api; else root.PikasTelemetry=api;
})(globalThis);
