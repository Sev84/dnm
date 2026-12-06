const $ = (id) => document.getElementById(id);
const truncate = (value, digits = 0) => Number.isFinite(value)
  ? value.toLocaleString("tr-TR", { minimumFractionDigits: digits, maximumFractionDigits: digits }) : "—";
const thresholds = [-500, 20000];
const weatherTypes = new Map([
  [0, "Açık"], [1, "Az bulutlu"], [2, "Parçalı bulutlu"], [3, "Kapalı"], [45, "Sis"], [48, "Kırağılı sis"],
  [51, "Hafif çisenti"], [53, "Çisenti"], [55, "Yoğun çisenti"], [56, "Donan çisenti"], [57, "Donan çisenti"],
  [61, "Hafif yağmur"], [63, "Yağmur"], [65, "Kuvvetli yağmur"], [66, "Donan yağmur"], [67, "Donan yağmur"],
  [71, "Hafif kar"], [73, "Kar"], [75, "Yoğun kar"], [77, "Kar taneleri"], [80, "Hafif sağanak"],
  [81, "Sağanak"], [82, "Kuvvetli sağanak"], [85, "Kar sağanağı"], [86, "Yoğun kar sağanağı"],
  [95, "Gök gürültülü sağanak"], [96, "Dolu ve gök gürültüsü"], [99, "Kuvvetli dolu ve gök gürültüsü"],
]);
let watch = null, weatherRequest = null, lastPosition = null, queryAt = 0, queryGrid = "";
let stream = null, context = null, sampling = null, micEpoch = 0, motionEpoch = 0, motionActive = false, motionAt = 0, motionTimer = null;

function showAltitude() {
  const altitude = lastPosition?.altitude;
  const uncertainty = lastPosition?.altitudeAccuracy;
  $("phone-altitude").textContent = Number.isFinite(altitude)
    ? `${truncate(altitude)} m${Number.isFinite(uncertainty) ? " (±" + truncate(uncertainty) + " m)" : ""}` : "—";
  const input = $("phone-threshold");
  const limit = input.valueAsNumber;
  const valid = Number.isFinite(limit) && limit >= thresholds[0] && limit <= thresholds[1];
  let message = "";
  if (!valid) message = "−500 ile 20.000 m arasında bir eşik girin.";
  else if (!lastPosition) message = "İrtifa için konum izlemeyi başlatın.";
  else if (!Number.isFinite(altitude)) message = "Telefon veya tarayıcı irtifa verisi sağlamadı.";
  else if (Number.isFinite(uncertainty) && Math.abs(altitude - limit) <= uncertainty) message = "İrtifa belirsizliği eşik değerini kapsıyor.";
  else if (altitude >= limit) message = "Cihazın bildirdiği irtifa eşiği aşıldı.";
  else message = "Cihazın bildirdiği irtifa eşik altında.";
  if ($("phone-altitude-status").textContent !== message) $("phone-altitude-status").textContent = message;
}

async function loadWeather({ latitude, longitude }) {
  const lat = latitude.toFixed(2), lon = longitude.toFixed(2), grid = `${lat},${lon}`;
  if (weatherRequest || Date.now() - queryAt < (grid === queryGrid ? 600000 : 60000)) return;
  const abort = new AbortController();
  weatherRequest = abort;
  const timeout = setTimeout(() => abort.abort(), 10000);
  queryGrid = grid;
  queryAt = Date.now();
  const params = new URLSearchParams({
    latitude: lat, longitude: lon,
    current: "temperature_2m,weather_code,surface_pressure,pressure_msl,wind_speed_10m,wind_gusts_10m",
    wind_speed_unit: "kmh", timezone: "auto",
  });
  $("phone-weather-status").textContent = "Bölgesel hava verisi yükleniyor…";
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      signal: abort.signal, credentials: "omit", referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw new Error("Weather response");
    const result = await response.json();
    if (weatherRequest !== abort || watch === null) return;
    const current = result.current;
    if (!current || !Number.isFinite(current.temperature_2m)) throw new Error("Weather data");
    $("phone-weather").textContent = `${weatherTypes.get(current.weather_code) || "Hava"} · ${truncate(current.temperature_2m, 1)} °C`;
    $("phone-pressure").textContent = `${truncate(current.surface_pressure, 1)} hPa`;
    $("phone-sea-pressure").textContent = `${truncate(current.pressure_msl, 1)} hPa`;
    $("phone-wind").textContent = `${truncate(current.wind_speed_10m, 1)} km/sa`;
    $("phone-gust").textContent = `${truncate(current.wind_gusts_10m, 1)} km/sa`;
    $("phone-terrain").textContent = `${truncate(result.elevation)} m`;
    $("phone-weather-status").textContent = "Model zamanı " + (current.time || "—").replace("T", " ");
  } catch {
    if (weatherRequest === abort && watch !== null) {
      $("phone-weather-status").textContent = "Hava verisine ulaşılamadı. Konumu durdurup yeniden deneyebilirsiniz.";
    }
  } finally {
    clearTimeout(timeout);
    if (weatherRequest === abort) weatherRequest = null;
  }
}

function clearLocation() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
  lastPosition = null;
  queryAt = 0;
  queryGrid = "";
  weatherRequest?.abort();
  weatherRequest = null;
  for (const id of ["phone-weather", "phone-pressure", "phone-sea-pressure", "phone-wind", "phone-gust", "phone-terrain"]) {
    $(id).textContent = "—";
  }
  $("phone-weather-status").textContent = "Konum izleme kapalı.";
  $("phone-gps").textContent = "Konumu aç";
  showAltitude();
}

$("phone-gps").addEventListener("click", () => {
  if (watch !== null) { clearLocation(); return; }
  if (!navigator.geolocation) {
    $("phone-weather-status").textContent = "Konum bu tarayıcıda kullanılamıyor.";
    return;
  }
  $("phone-gps").textContent = "Konumu durdur";
  $("phone-weather-status").textContent = "Konum izni veya telefon konumu bekleniyor…";
  watch = navigator.geolocation.watchPosition(({coords}) => {
    if (watch === null) return;
    lastPosition = coords;
    showAltitude();
    loadWeather(coords);
  }, (error) => {
    clearLocation();
    $("phone-weather-status").textContent = error.code === 1
      ? "Konum izni verilmedi." : "Telefon konumu alınamadı. Konum servislerini kontrol edip tekrar deneyin.";
  }, { enableHighAccuracy: true, maximumAge: 7500, timeout: 18000 });
});
$("phone-threshold").addEventListener("input", showAltitude);

function stopMicrophone() {
  micEpoch++;
  clearInterval(sampling);
  sampling = null;
  stream?.getTracks().forEach(track => track.stop());
  stream = null;
  context?.close().catch(() => {});
  context = null;
  $("phone-mic").textContent = "Mikrofonu aç";
  $("phone-mic-level").textContent = "—";
  $("phone-mic-status").textContent = "";
}

$("phone-mic").addEventListener("click", async () => {
  if (context) { stopMicrophone(); return; }
  const Audio = window.AudioContext || window.webkitAudioContext;
  const status = $("phone-mic-status");
  if (!navigator.mediaDevices?.getUserMedia || !Audio) {
    status.textContent = "Mikrofon bu tarayıcıda kullanılamıyor.";
    return;
  }
  const epoch = ++micEpoch;
  try {
    context = new Audio();
    const activeContext = context;
    const resumed = activeContext.resume().catch(() => {});
    $("phone-mic").textContent = "Mikrofonu durdur";
    status.textContent = "Mikrofon izni bekleniyor…";
    const deviceStream = await navigator.mediaDevices.getUserMedia({ audio: {
      echoCancellation: false, noiseSuppression: false, autoGainControl: false,
    } });
    if (epoch !== micEpoch) {
      deviceStream.getTracks().forEach(track => track.stop());
      return;
    }
    stream = deviceStream;
    await resumed;
    if (epoch !== micEpoch) return;
    const analyser = activeContext.createAnalyser();
    analyser.fftSize = 2048;
    activeContext.createMediaStreamSource(stream).connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    sampling = setInterval(() => {
      analyser.getFloatTimeDomainData(buffer);
      let sum = 0;
      for (const value of buffer) sum += value * value;
      const rms = Math.sqrt(sum / buffer.length);
      $("phone-mic-level").textContent = `${truncate(Math.max(-100, 20 * Math.log10(rms)), 1)} dBFS`;
    }, 200);
    status.textContent = "Ses sinyali telefonda işleniyor.";
  } catch {
    if (epoch !== micEpoch) return;
    stopMicrophone();
    status.textContent = "Mikrofon açılmadı. İzinleri ve cihaz erişimini kontrol edin.";
  }
});

function onMotion(event) {
  if (performance.now() - motionAt < 160) return;
  const a = event.accelerationIncludingGravity;
  if (!a || ![a.x, a.y, a.z].every(Number.isFinite)) return;
  motionAt = performance.now();
  clearTimeout(motionTimer);
  $("phone-motion-level").textContent = `${truncate(Math.hypot(a.x, a.y, a.z) / 9.80665, 2)} g`;
  $("phone-motion-status").textContent = "Yerçekimi dâhil toplam ivme.";
}

function stopMotion() {
  motionEpoch++;
  motionActive = false;
  clearTimeout(motionTimer);
  window.removeEventListener("devicemotion", onMotion);
  $("phone-motion").textContent = "Hareketi izle";
  $("phone-motion-level").textContent = "—";
  $("phone-motion-status").textContent = "";
}

$("phone-motion").addEventListener("click", async () => {
  if (motionActive) { stopMotion(); return; }
  const status = $("phone-motion-status");
  const Sensor = window.DeviceMotionEvent;
  if (!Sensor) {
    status.textContent = "Hareket sensörü bu tarayıcıda kullanılamıyor.";
    return;
  }
  const epoch = ++motionEpoch;
  try {
    if (typeof Sensor.requestPermission === "function" && await Sensor.requestPermission() !== "granted") {
      if (epoch === motionEpoch) status.textContent = "Hareket sensörü izni verilmedi.";
      return;
    }
    if (epoch !== motionEpoch) return;
    motionActive = true;
    motionAt = 0;
    $("phone-motion").textContent = "Hareketi durdur";
    status.textContent = "Hareket verisi bekleniyor…";
    window.addEventListener("devicemotion", onMotion);
    motionTimer = setTimeout(() => { status.textContent = "Tarayıcı hareket verisi sağlamadı."; }, 3500);
  } catch {
    if (epoch === motionEpoch) status.textContent = "Hareket sensörüne erişilemedi.";
  }
});

export function stopPhoneSensors() {
  if (watch !== null) clearLocation();
  if (context) {
    stopMicrophone();
    $("phone-mic-status").textContent = "";
  }
  stopMotion();
  $("phone-motion-status").textContent = "";
}
for (const id of ["phone-mic", "phone-motion", "phone-gps"]) $(id).disabled = false;
window.addEventListener("pagehide", stopPhoneSensors);
