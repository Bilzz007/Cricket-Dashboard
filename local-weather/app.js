(() => {
  const els = {
    sky: document.getElementById("sky"),
    status: document.getElementById("status"),
    place: document.getElementById("place"),
    condition: document.getElementById("condition"),
    temp: document.getElementById("temp"),
    briefing: document.getElementById("briefing"),
    metrics: document.getElementById("metrics"),
    feels: document.getElementById("feels"),
    humidity: document.getElementById("humidity"),
    wind: document.getElementById("wind"),
    range: document.getElementById("range"),
    updated: document.getElementById("updated"),
    voiceBtn: document.getElementById("voiceBtn"),
    retryBtn: document.getElementById("retryBtn"),
    canvas: document.getElementById("atmosphere"),
  };

  const WMO = {
    0: { label: "Clear sky", mood: "clear" },
    1: { label: "Mainly clear", mood: "clear" },
    2: { label: "Partly cloudy", mood: "cloud" },
    3: { label: "Overcast", mood: "cloud" },
    45: { label: "Fog", mood: "cloud" },
    48: { label: "Icy fog", mood: "cloud" },
    51: { label: "Light drizzle", mood: "rain" },
    53: { label: "Drizzle", mood: "rain" },
    55: { label: "Heavy drizzle", mood: "rain" },
    56: { label: "Freezing drizzle", mood: "rain" },
    57: { label: "Freezing drizzle", mood: "rain" },
    61: { label: "Light rain", mood: "rain" },
    63: { label: "Rain", mood: "rain" },
    65: { label: "Heavy rain", mood: "rain" },
    66: { label: "Freezing rain", mood: "rain" },
    67: { label: "Freezing rain", mood: "rain" },
    71: { label: "Light snow", mood: "snow" },
    73: { label: "Snow", mood: "snow" },
    75: { label: "Heavy snow", mood: "snow" },
    77: { label: "Snow grains", mood: "snow" },
    80: { label: "Light showers", mood: "rain" },
    81: { label: "Showers", mood: "rain" },
    82: { label: "Heavy showers", mood: "rain" },
    85: { label: "Snow showers", mood: "snow" },
    86: { label: "Heavy snow showers", mood: "snow" },
    95: { label: "Thunderstorm", mood: "storm" },
    96: { label: "Thunderstorm with hail", mood: "storm" },
    99: { label: "Thunderstorm with hail", mood: "storm" },
  };

  const state = {
    briefing: "",
    units: detectUnits(),
    particles: [],
    mood: "clear",
    raf: 0,
  };

  function detectUnits() {
    const locale = navigator.language || "en";
    const fahrenheit = /\b(US|LR|MM)\b/i.test(locale) || locale.toLowerCase().endsWith("-us");
    return fahrenheit
      ? { temp: "fahrenheit", wind: "mph", tempLabel: "F", windLabel: "mph" }
      : { temp: "celsius", wind: "kmh", tempLabel: "C", windLabel: "km/h" };
  }

  function weatherInfo(code) {
    return WMO[code] || { label: "Current conditions", mood: "cloud" };
  }

  function setStatus(text) {
    els.status.textContent = text;
  }

  function setLoading(on) {
    document.body.classList.toggle("is-loading", on);
    document.body.classList.remove("is-error");
  }

  function showError(message) {
    document.body.classList.remove("is-loading");
    document.body.classList.add("is-error");
    setStatus("Offline");
    els.place.textContent = "Location unavailable";
    els.condition.textContent = "Weather paused";
    els.temp.innerHTML = "--<span>°</span>";
    els.briefing.textContent = message;
    els.metrics.hidden = true;
    els.voiceBtn.hidden = true;
    els.retryBtn.hidden = false;
    els.updated.textContent = "Weather unavailable";
  }

  function greetingFor(date) {
    const hour = date.getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }

  function round(value) {
    return Math.round(Number(value));
  }

  function formatTemp(value) {
    return `${round(value)}°${state.units.tempLabel}`;
  }

  function windCardinal(degrees) {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round(degrees / 45) % 8];
  }

  async function getJson(url) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Request failed (${response.status})`);
      }
      return response.json();
    } finally {
      window.clearTimeout(timer);
    }
  }

  function getGpsPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not available"));
        return;
      }
      const timer = window.setTimeout(() => {
        reject(new Error("Location request timed out"));
      }, 10000);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          window.clearTimeout(timer);
          resolve(position);
        },
        (error) => {
          window.clearTimeout(timer);
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 9000,
          maximumAge: 0,
        }
      );
    });
  }

  async function locateByIp() {
    try {
      const data = await getJson("https://ipwho.is/");
      if (data.success && data.latitude != null && data.longitude != null) {
        return {
          latitude: Number(data.latitude),
          longitude: Number(data.longitude),
          place: [data.city, data.country].filter(Boolean).join(", "),
          source: "network",
        };
      }
    } catch (_error) {
      // Try the backup network locator.
    }

    const data = await getJson("https://get.geojs.io/v1/ip/geo.json");
    if (data.latitude == null || data.longitude == null) {
      throw new Error("Could not estimate location");
    }
    return {
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
      place: [data.city, data.country].filter(Boolean).join(", "),
      source: "network",
    };
  }

  async function resolvePlace(latitude, longitude, fallback) {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      localityLanguage: "en",
    });
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`;

    try {
      const data = await getJson(url);
      const city = data.city || data.locality || data.principalSubdivision;
      const country = data.countryName;
      if (city || country) {
        return [city, country].filter(Boolean).join(", ");
      }
    } catch (_error) {
      // Fall through to the backup locator.
    }

    try {
      const backup = new URLSearchParams({
        lat: String(latitude),
        lon: String(longitude),
      });
      const data = await getJson(`https://geocoding.sh/reverse-geocode?${backup}`);
      if (data.city || data.country) {
        return [data.city, data.country].filter(Boolean).join(", ");
      }
    } catch (_error) {
      // Keep the fallback label.
    }

    return fallback || "Current location";
  }

  async function fetchWeather(latitude, longitude) {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "weather_code",
        "wind_speed_10m",
        "wind_direction_10m",
        "is_day",
      ].join(","),
      daily: ["temperature_2m_max", "temperature_2m_min"].join(","),
      timezone: "auto",
      forecast_days: "1",
      temperature_unit: state.units.temp,
      wind_speed_unit: state.units.wind,
    });
    return getJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  }

  function renderWeather(place, weather) {
    const current = weather.current;
    const info = weatherInfo(current.weather_code);
    const localNow = new Date();
    const spokenTemp = `${round(current.temperature_2m)} degrees`;
    const feels = `${round(current.apparent_temperature)} degrees`;
    const wind = `${round(current.wind_speed_10m)} ${state.units.windLabel === "mph" ? "miles per hour" : "kilometers per hour"}`;
    const high = round(weather.daily.temperature_2m_max[0]);
    const low = round(weather.daily.temperature_2m_min[0]);

    state.briefing = `${greetingFor(localNow)}. In ${place}, it is ${info.label.toLowerCase()} and ${spokenTemp}. Feels like ${feels}. Humidity ${current.relative_humidity_2m} percent. Wind ${wind}. Today's range is ${low} to ${high} degrees.`;

    const mood =
      info.mood === "clear"
        ? current.is_day
          ? "day-clear"
          : "night"
        : info.mood === "storm"
          ? "storm"
          : info.mood === "rain"
            ? "rain"
            : current.is_day
              ? "day-clear"
              : "night";

    els.sky.dataset.mood = mood;
    state.mood = info.mood;
    setStatus(current.is_day ? "Day watch" : "Night watch");
    els.place.textContent = place;
    els.condition.textContent = info.label;
    els.temp.innerHTML = `${round(current.temperature_2m)}<span>°${state.units.tempLabel}</span>`;
    els.briefing.textContent = state.briefing;
    els.feels.textContent = formatTemp(current.apparent_temperature);
    els.humidity.textContent = `${current.relative_humidity_2m}%`;
    els.wind.textContent = `${round(current.wind_speed_10m)} ${state.units.windLabel} ${windCardinal(current.wind_direction_10m)}`;
    els.range.textContent = `${low}° / ${high}°`;
    els.metrics.hidden = false;
    els.updated.textContent = `Updated ${new Date(current.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    document.body.classList.remove("is-loading", "is-error");
    seedParticles();
  }

  function speakBriefing() {
    if (!state.briefing || !window.speechSynthesis) return false;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(state.briefing);
    utterance.rate = 0.96;
    utterance.pitch = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((voice) => /en-GB/i.test(voice.lang) && /male|daniel|george|ryan/i.test(voice.name)) ||
      voices.find((voice) => /en-GB/i.test(voice.lang)) ||
      voices.find((voice) => /^en/i.test(voice.lang));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
    return true;
  }

  function armVoice() {
    els.voiceBtn.hidden = false;
    const trySpeak = () => {
      const started = speakBriefing();
      if (started) {
        window.setTimeout(() => {
          if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
            els.voiceBtn.hidden = false;
          } else {
            els.voiceBtn.hidden = true;
          }
        }, 400);
      }
    };
    trySpeak();
  }

  async function locate() {
    setStatus("Acquiring position");
    els.briefing.textContent = "Finding your location so the weather can be local.";
    try {
      const position = await getGpsPosition();
      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        source: "gps",
      };
    } catch (_error) {
      setStatus("Using network location");
      return locateByIp();
    }
  }

  async function boot() {
    setLoading(true);
    els.retryBtn.hidden = true;
    setStatus("Initializing");
    try {
      const location = await locate();
      setStatus("Reading weather");
      els.place.textContent = location.place || "Current location";
      els.briefing.textContent = "Reading the weather for your location.";
      els.updated.textContent = "Fetching local conditions";
      const [place, weather] = await Promise.all([
        location.place
          ? Promise.resolve(location.place)
          : resolvePlace(location.latitude, location.longitude, "Current location"),
        fetchWeather(location.latitude, location.longitude),
      ]);
      renderWeather(place, weather);
      armVoice();
    } catch (_error) {
      showError("I could not read the weather for your location. Check the connection and open this page again.");
    }
  }

  function resizeCanvas() {
    const canvas = els.canvas;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(window.innerWidth * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function seedParticles() {
    const count = state.mood === "rain" || state.mood === "storm" ? 90 : 48;
    state.particles = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      z: Math.random() * 1 + 0.3,
      drift: Math.random() * 0.4 - 0.2,
    }));
  }

  function drawAtmosphere() {
    const ctx = els.canvas.getContext("2d");
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const raining = state.mood === "rain" || state.mood === "storm";
    for (const particle of state.particles) {
      if (raining) {
        particle.y += 8 * particle.z;
        particle.x += particle.drift;
        if (particle.y > window.innerHeight) {
          particle.y = -10;
          particle.x = Math.random() * window.innerWidth;
        }
        ctx.strokeStyle = "rgba(160, 220, 255, 0.28)";
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x + 1.2, particle.y + 10 * particle.z);
        ctx.stroke();
      } else {
        particle.y += 0.15 * particle.z;
        particle.x += particle.drift * 0.3;
        if (particle.y > window.innerHeight) particle.y = 0;
        ctx.fillStyle = `rgba(180, 240, 255, ${0.18 + particle.z * 0.25})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.z * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    state.raf = window.requestAnimationFrame(drawAtmosphere);
  }

  els.voiceBtn.addEventListener("click", () => {
    speakBriefing();
    els.voiceBtn.hidden = true;
  });

  els.retryBtn.addEventListener("click", () => {
    boot();
  });

  window.addEventListener("resize", resizeCanvas);
  if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {};
  }

  resizeCanvas();
  seedParticles();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    drawAtmosphere();
  }
  boot();
})();
