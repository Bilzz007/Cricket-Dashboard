(() => {
  const els = {
    sky: document.getElementById("sky"),
    status: document.getElementById("status"),
    clock: document.getElementById("clock"),
    place: document.getElementById("place"),
    condition: document.getElementById("condition"),
    temp: document.getElementById("temp"),
    briefing: document.getElementById("briefing"),
    metrics: document.getElementById("metrics"),
    feels: document.getElementById("feels"),
    humidity: document.getElementById("humidity"),
    wind: document.getElementById("wind"),
    range: document.getElementById("range"),
    hours: document.getElementById("hours"),
    updated: document.getElementById("updated"),
    voiceBtn: document.getElementById("voiceBtn"),
    retryBtn: document.getElementById("retryBtn"),
    refreshBtn: document.getElementById("refreshBtn"),
    reactorBtn: document.getElementById("reactorBtn"),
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

  const FAHRENHEIT_COUNTRIES = new Set(["US", "LR", "MM", "BS", "BZ", "KY", "PW"]);

  const state = {
    briefing: "",
    units: metricUnits(),
    particles: [],
    mood: "clear",
    raf: 0,
    timezone: undefined,
    lastFix: null,
    spokenOnce: false,
    booting: false,
    refreshTimer: 0,
  };

  function metricUnits() {
    return { temp: "celsius", wind: "kmh", tempLabel: "C", windLabel: "km/h", spokenWind: "kilometers per hour" };
  }

  function imperialUnits() {
    return { temp: "fahrenheit", wind: "mph", tempLabel: "F", windLabel: "mph", spokenWind: "miles per hour" };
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
    els.hours.hidden = true;
    els.voiceBtn.hidden = true;
    els.refreshBtn.hidden = true;
    els.retryBtn.hidden = false;
    els.updated.textContent = "Weather unavailable";
  }

  function hourInZone(timeZone) {
    if (!timeZone) return new Date().getHours();
    const hour = new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone,
    }).format(new Date());
    return Number(hour);
  }

  function greetingFor(timeZone) {
    const hour = hourInZone(timeZone);
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }

  function formatClock(timeZone) {
    return new Intl.DateTimeFormat([], {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timeZone || undefined,
    }).format(new Date());
  }

  function tickClock() {
    els.clock.textContent = formatClock(state.timezone);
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
          countryCode: data.country_code || "",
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
      countryCode: data.country_code || "",
      source: "network",
    };
  }

  async function resolvePlace(latitude, longitude, fallback) {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      localityLanguage: "en",
    });

    try {
      const data = await getJson(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`
      );
      const city = data.city || data.locality || data.principalSubdivision;
      const country = data.countryName;
      if (city || country) {
        return {
          place: [city, country].filter(Boolean).join(", "),
          countryCode: data.countryCode || "",
        };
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
        return {
          place: [data.city, data.country].filter(Boolean).join(", "),
          countryCode: data.country_code || "",
        };
      }
    } catch (_error) {
      // Keep the fallback label.
    }

    return { place: fallback || "Current location", countryCode: "" };
  }

  async function fetchWeather(latitude, longitude, units) {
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
        "precipitation",
      ].join(","),
      hourly: ["temperature_2m", "weather_code", "precipitation_probability"].join(","),
      daily: ["temperature_2m_max", "temperature_2m_min", "precipitation_probability_max"].join(","),
      timezone: "auto",
      forecast_days: "2",
      temperature_unit: units.temp,
      wind_speed_unit: units.wind,
    });
    return getJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  }

  function nextHours(weather) {
    const times = weather.hourly?.time || [];
    const temps = weather.hourly?.temperature_2m || [];
    const codes = weather.hourly?.weather_code || [];
    const rain = weather.hourly?.precipitation_probability || [];
    const currentHour = String(weather.current?.time || "").slice(0, 13);
    const items = [];

    for (let i = 0; i < times.length && items.length < 6; i += 1) {
      if (String(times[i]).slice(0, 13) < currentHour) continue;
      const hour = Number(String(times[i]).slice(11, 13));
      const suffix = hour >= 12 ? "PM" : "AM";
      const hour12 = hour % 12 || 12;
      items.push({
        label: `${hour12} ${suffix}`,
        temp: round(temps[i]),
        rain: rain[i],
        condition: weatherInfo(codes[i]).label,
      });
    }
    return items;
  }

  function renderHours(weather) {
    const items = nextHours(weather);
    els.hours.replaceChildren();
    for (const item of items) {
      const li = document.createElement("li");
      const time = document.createElement("span");
      const temp = document.createElement("strong");
      const rain = document.createElement("em");
      time.textContent = item.label;
      temp.textContent = `${item.temp}°`;
      rain.textContent = item.rain == null ? item.condition : `${item.rain}% rain`;
      li.append(time, temp, rain);
      els.hours.append(li);
    }
    els.hours.hidden = items.length === 0;
  }

  function renderWeather(place, weather, source) {
    const current = weather.current;
    const info = weatherInfo(current.weather_code);
    const spokenTemp = `${round(current.temperature_2m)} degrees`;
    const feels = `${round(current.apparent_temperature)} degrees`;
    const wind = `${round(current.wind_speed_10m)} ${state.units.spokenWind}`;
    const high = round(weather.daily.temperature_2m_max[0]);
    const low = round(weather.daily.temperature_2m_min[0]);
    const rainChance = weather.daily.precipitation_probability_max?.[0];
    const rainLine =
      rainChance == null
        ? ""
        : rainChance === 0
          ? " No rain is expected today."
          : ` Chance of rain today is ${rainChance} percent.`;

    state.timezone = weather.timezone;
    state.briefing = `${greetingFor(weather.timezone)}. In ${place}, it is ${info.label.toLowerCase()} and ${spokenTemp}. Feels like ${feels}. Humidity ${current.relative_humidity_2m} percent. Wind ${wind}. Today's range is ${low} to ${high} degrees.${rainLine}`;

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
    document.body.dataset.mood = mood;
    state.mood = info.mood;
    setStatus(source === "network" ? "Approximate location" : current.is_day ? "Day watch" : "Night watch");
    els.place.textContent = place;
    els.condition.textContent = info.label;
    els.temp.innerHTML = `${round(current.temperature_2m)}<span>°${state.units.tempLabel}</span>`;
    els.briefing.textContent = state.briefing;
    els.feels.textContent = formatTemp(current.apparent_temperature);
    els.humidity.textContent = `${current.relative_humidity_2m}%`;
    els.wind.textContent = `${round(current.wind_speed_10m)} ${state.units.windLabel} ${windCardinal(current.wind_direction_10m)}`;
    els.range.textContent = `${low}° / ${high}°`;
    els.metrics.hidden = false;
    renderHours(weather);
    tickClock();
    els.updated.textContent = `Updated ${formatClock(weather.timezone)}`;
    els.refreshBtn.hidden = false;
    els.retryBtn.hidden = true;
    document.body.classList.remove("is-loading", "is-error");
    seedParticles();
  }

  function speakBriefing() {
    if (!state.briefing || !window.speechSynthesis) return false;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(state.briefing);
    utterance.rate = 0.94;
    utterance.pitch = 0.9;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((voice) => /en-GB/i.test(voice.lang) && /male|daniel|george|ryan/i.test(voice.name)) ||
      voices.find((voice) => /en-GB/i.test(voice.lang)) ||
      voices.find((voice) => /^en/i.test(voice.lang));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
    state.spokenOnce = true;
    return true;
  }

  function armVoice() {
    els.voiceBtn.hidden = false;
    const started = speakBriefing();
    if (!started) return;
    window.setTimeout(() => {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        els.voiceBtn.hidden = true;
      } else {
        els.voiceBtn.hidden = false;
      }
    }, 450);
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

  async function boot(options = {}) {
    if (state.booting) return;
    state.booting = true;
    const speak = options.speak !== false;
    const keepReading = !els.metrics.hidden;
    setLoading(true);
    els.retryBtn.hidden = true;
    setStatus(keepReading ? "Refreshing" : "Initializing");
    try {
      const location = options.reuseFix && state.lastFix ? state.lastFix : await locate();
      state.lastFix = location;
      setStatus("Reading weather");
      if (!keepReading) {
        els.place.textContent = location.place || "Current location";
        els.briefing.textContent = "Reading the weather for your location.";
        els.updated.textContent = "Fetching local conditions";
      }

      const resolved = location.place
        ? { place: location.place, countryCode: location.countryCode || "" }
        : await resolvePlace(location.latitude, location.longitude, "Current location");

      state.units = FAHRENHEIT_COUNTRIES.has(String(resolved.countryCode).toUpperCase())
        ? imperialUnits()
        : metricUnits();

      const weather = await fetchWeather(location.latitude, location.longitude, state.units);
      renderWeather(resolved.place, weather, location.source);
      if (speak) armVoice();
    } catch (_error) {
      showError("I could not read the weather for your location. Check the connection and try again.");
    } finally {
      state.booting = false;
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

  function hearBriefing() {
    if (!state.briefing) return;
    speakBriefing();
    els.voiceBtn.hidden = true;
  }

  els.voiceBtn.addEventListener("click", hearBriefing);
  els.reactorBtn.addEventListener("click", hearBriefing);

  els.retryBtn.addEventListener("click", () => {
    boot({ speak: true });
  });

  els.refreshBtn.addEventListener("click", () => {
    boot({ speak: false, reuseFix: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.lastFix) {
      boot({ speak: false, reuseFix: true });
    }
  });

  window.addEventListener("resize", resizeCanvas);
  if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {};
  }

  resizeCanvas();
  seedParticles();
  tickClock();
  window.setInterval(tickClock, 15000);
  state.refreshTimer = window.setInterval(() => {
    if (document.visibilityState === "visible" && state.lastFix) {
      boot({ speak: false, reuseFix: true });
    }
  }, 10 * 60 * 1000);

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    drawAtmosphere();
  }
  boot({ speak: true });
})();
