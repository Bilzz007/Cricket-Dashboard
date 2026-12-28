(() => {
  const core = window.WeatherCore;
  const els = {
    sky: document.getElementById("sky"),
    status: document.getElementById("status"),
    clock: document.getElementById("clock"),
    place: document.getElementById("place"),
    condition: document.getElementById("condition"),
    temp: document.getElementById("temp"),
    briefing: document.getElementById("briefing"),
    hearHint: document.getElementById("hearHint"),
    metrics: document.getElementById("metrics"),
    feels: document.getElementById("feels"),
    humidity: document.getElementById("humidity"),
    wind: document.getElementById("wind"),
    range: document.getElementById("range"),
    uv: document.getElementById("uv"),
    visibility: document.getElementById("visibility"),
    sunline: document.getElementById("sunline"),
    glyph: document.getElementById("glyph"),
    hours: document.getElementById("hours"),
    updated: document.getElementById("updated"),
    voiceBtn: document.getElementById("voiceBtn"),
    retryBtn: document.getElementById("retryBtn"),
    refreshBtn: document.getElementById("refreshBtn"),
    reactorBtn: document.getElementById("reactorBtn"),
    briefingAudio: document.getElementById("briefingAudio"),
    canvas: document.getElementById("atmosphere"),
  };

  const SILENT_WAV =
    "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

  const state = {
    briefing: "",
    units: core.unitsForCountry(""),
    particles: [],
    mood: "clear",
    raf: 0,
    timezone: undefined,
    lastFix: null,
    booting: false,
    speaking: false,
    utterance: null,
    speakToken: 0,
    audioUnlocked: false,
  };

  function setStatus(text) {
    els.status.textContent = text;
  }

  function setLoading(on) {
    document.body.classList.toggle("is-loading", on);
    document.body.classList.remove("is-error");
  }

  function showHearControls(on) {
    els.voiceBtn.hidden = !on;
    els.hearHint.hidden = !on;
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
    els.sunline.hidden = true;
    els.glyph.textContent = "";
    showHearControls(false);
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

  function formatTemp(value) {
    return `${core.round(value)}°${state.units.tempLabel}`;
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
        "uv_index",
        "visibility",
        "wind_gusts_10m",
      ].join(","),
      hourly: ["temperature_2m", "weather_code", "precipitation_probability"].join(","),
      daily: [
        "temperature_2m_max",
        "temperature_2m_min",
        "precipitation_probability_max",
        "sunrise",
        "sunset",
        "uv_index_max",
      ].join(","),
      timezone: "auto",
      forecast_days: "2",
      temperature_unit: units.temp,
      wind_speed_unit: units.wind,
    });
    return getJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  }

  function renderHours(weather) {
    const items = core.nextHours(weather, 6);
    els.hours.replaceChildren();
    for (const item of items) {
      const li = document.createElement("li");
      const time = document.createElement("span");
      const temp = document.createElement("strong");
      const rain = document.createElement("em");
      time.textContent = item.label;
      temp.textContent = `${item.temp}°`;
      rain.textContent = item.rain == null ? item.condition : `${item.condition} · ${item.rain}%`;
      li.append(time, temp, rain);
      els.hours.append(li);
    }
    els.hours.hidden = items.length === 0;
  }

  function renderWeather(place, weather, source) {
    const current = weather.current;
    const info = core.weatherInfo(current.weather_code);
    const high = core.round(weather.daily.temperature_2m_max[0]);
    const low = core.round(weather.daily.temperature_2m_min[0]);
    const sunrise = core.formatHourStamp(weather.daily.sunrise?.[0]);
    const sunset = core.formatHourStamp(weather.daily.sunset?.[0]);

    state.timezone = weather.timezone;
    state.briefing = core.buildBriefing(
      place,
      weather,
      state.units,
      hourInZone(weather.timezone)
    );
    state.mood = info.mood;

    const mood = core.moodFor(current.weather_code, current.is_day);
    els.sky.dataset.mood = mood;
    document.body.dataset.mood = mood;
    setStatus(source === "network" ? "Approximate location" : current.is_day ? "Day watch" : "Night watch");
    els.place.textContent = place;
    els.condition.textContent = info.label;
    els.glyph.textContent = core.glyphSymbol(core.glyphFor(current.weather_code, current.is_day));
    els.temp.innerHTML = `${core.round(current.temperature_2m)}<span>°${state.units.tempLabel}</span>`;
    els.briefing.textContent = state.briefing;
    els.feels.textContent = formatTemp(current.apparent_temperature);
    els.humidity.textContent = `${current.relative_humidity_2m}%`;
    els.wind.textContent = `${core.round(current.wind_speed_10m)} ${state.units.windLabel} ${core.windCardinal(current.wind_direction_10m)}`;
    els.range.textContent = `${low}° / ${high}°`;
    els.uv.textContent = core.uvLabel(current.is_day ? current.uv_index : weather.daily.uv_index_max?.[0]);
    els.visibility.textContent = core.formatVisibility(current.visibility, state.units);
    els.metrics.hidden = false;
    if (sunrise && sunset) {
      els.sunline.hidden = false;
      els.sunline.textContent = `Sunrise ${sunrise}  ·  Sunset ${sunset}`;
    } else {
      els.sunline.hidden = true;
    }
    renderHours(weather);
    tickClock();
    els.updated.textContent = `Updated ${formatClock(weather.timezone)}`;
    els.refreshBtn.hidden = false;
    els.retryBtn.hidden = true;
    showHearControls(true);
    els.voiceBtn.textContent = "Hear briefing";
    els.hearHint.textContent = isAppleMobile()
      ? "Tap Hear briefing. Turn the volume up."
      : window.speechSynthesis
        ? "Tap Hear briefing to listen."
        : "This browser cannot speak the briefing.";
    document.body.classList.remove("is-loading", "is-error");
    seedParticles();
  }

  function pickVoice() {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((voice) => /en-GB/i.test(voice.lang) && /male|daniel|george|ryan/i.test(voice.name)) ||
      voices.find((voice) => /en-GB/i.test(voice.lang)) ||
      voices.find((voice) => /^en/i.test(voice.lang)) ||
      null
    );
  }

  function setSpeakingUi(on, message) {
    state.speaking = on;
    els.voiceBtn.textContent = on ? "Speaking" : "Hear briefing";
    els.hearHint.hidden = false;
    els.hearHint.textContent = message;
  }

  function isAppleMobile() {
    const ua = navigator.userAgent || "";
    return /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function briefingAudioUrl(text) {
    return (
      "https://libre-tts-nu.vercel.app/api/tts?v=en-GB-RyanNeural&r=-10%25&p=-6Hz&t=" +
      encodeURIComponent(text)
    );
  }

  function unlockAudio() {
    const audio = els.briefingAudio;
    if (!audio || state.audioUnlocked) return;
    audio.src = SILENT_WAV;
    const playAttempt = audio.play();
    if (playAttempt && playAttempt.then) {
      playAttempt
        .then(() => {
          state.audioUnlocked = true;
          audio.pause();
        })
        .catch(() => {});
    }
  }

  function stopSpeaking() {
    state.speakToken += 1;
    state.utterance = null;
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (els.briefingAudio) {
      els.briefingAudio.pause();
    }
  }

  function speakWithBrowser() {
    return new Promise((resolve) => {
      if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function") {
        resolve(false);
        return;
      }
      if (!window.speechSynthesis.getVoices().length) {
        resolve(false);
        return;
      }

      const token = state.speakToken;
      const utterance = new SpeechSynthesisUtterance(state.briefing);
      state.utterance = utterance;
      utterance.lang = "en-GB";
      utterance.rate = 0.88;
      utterance.pitch = 0.82;
      utterance.volume = 1;
      const voice = pickVoice();
      if (voice) utterance.voice = voice;

      let started = false;
      const watchdog = window.setTimeout(() => {
        if (!started && token === state.speakToken) {
          window.speechSynthesis.cancel();
          resolve(false);
        }
      }, 800);

      utterance.onstart = () => {
        if (token !== state.speakToken) return;
        started = true;
        window.clearTimeout(watchdog);
        setSpeakingUi(true, "Speaking the weather briefing.");
      };
      utterance.onend = () => {
        if (token !== state.speakToken) return;
        window.clearTimeout(watchdog);
        setSpeakingUi(false, "Tap Hear briefing to listen again.");
        resolve(true);
      };
      utterance.onerror = () => {
        if (token !== state.speakToken) return;
        window.clearTimeout(watchdog);
        resolve(false);
      };

      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.speak(utterance);
    });
  }

  function playAudioChunk(text) {
    return new Promise((resolve, reject) => {
      const audio = els.briefingAudio;
      const url = briefingAudioUrl(text);
      audio.src = url;
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error("Audio briefing failed"));
      const playAttempt = audio.play();
      if (playAttempt && playAttempt.catch) {
        playAttempt.catch(reject);
      }
    });
  }

  async function speakWithAudio() {
    const chunks = core.chunkSpeech(state.briefing, 160);
    if (!chunks.length) return false;
    setSpeakingUi(true, "Speaking the weather briefing.");
    try {
      for (const chunk of chunks) {
        await playAudioChunk(chunk);
      }
      setSpeakingUi(false, "Tap Hear briefing to listen again.");
      return true;
    } catch (_error) {
      return false;
    }
  }

  function playBriefingOnApple() {
    if (!state.briefing || !els.briefingAudio) return false;
    stopSpeaking();
    const audio = els.briefingAudio;
    audio.setAttribute("playsinline", "true");
    audio.setAttribute("webkit-playsinline", "true");
    audio.src = briefingAudioUrl(state.briefing);
    setSpeakingUi(true, "Speaking the weather briefing.");
    audio.onended = () => {
      setSpeakingUi(false, "Tap Hear briefing to listen again.");
    };
    audio.onerror = () => {
      setSpeakingUi(false, "Could not play the briefing. Turn the volume up and tap Hear briefing again.");
    };
    const playAttempt = audio.play();
    if (playAttempt && playAttempt.catch) {
      playAttempt.catch(() => {
        setSpeakingUi(false, "Could not play the briefing. Turn the volume up and tap Hear briefing again.");
      });
    }
    return true;
  }

  async function speakBriefing() {
    if (!state.briefing) return false;
    if (isAppleMobile()) {
      return playBriefingOnApple();
    }
    stopSpeaking();
    const token = state.speakToken;
    setSpeakingUi(true, "Starting the weather briefing.");

    const browserSpoke = await speakWithBrowser();
    if (token !== state.speakToken) return false;
    if (browserSpoke) return true;

    const audioSpoke = await speakWithAudio();
    if (token !== state.speakToken) return false;
    if (audioSpoke) return true;

    setSpeakingUi(false, "Could not play the briefing. Check volume and tap Hear briefing again.");
    return false;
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

      state.units = core.unitsForCountry(resolved.countryCode);
      const weather = await fetchWeather(location.latitude, location.longitude, state.units);
      renderWeather(resolved.place, weather, location.source);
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
    const count = state.mood === "rain" || state.mood === "storm" || state.mood === "snow" ? 90 : 48;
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
    const snowing = state.mood === "snow";
    if (state.mood === "storm" && Math.random() > 0.985) {
      ctx.fillStyle = "rgba(210, 230, 255, 0.08)";
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    }
    for (const particle of state.particles) {
      if (snowing) {
        particle.y += 1.4 * particle.z;
        particle.x += Math.sin((particle.y + particle.x) / 28) * 0.6;
        if (particle.y > window.innerHeight) {
          particle.y = -8;
          particle.x = Math.random() * window.innerWidth;
        }
        ctx.fillStyle = `rgba(230, 245, 255, ${0.35 + particle.z * 0.35})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, 1.2 + particle.z, 0, Math.PI * 2);
        ctx.fill();
      } else if (raining) {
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

  function hearBriefing(event) {
    if (event) event.preventDefault();
    unlockAudio();
    speakBriefing();
  }

  els.voiceBtn.addEventListener("click", hearBriefing);
  els.reactorBtn.addEventListener("click", hearBriefing);

  els.retryBtn.addEventListener("click", () => {
    boot();
  });

  els.refreshBtn.addEventListener("click", () => {
    boot({ reuseFix: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.lastFix) {
      boot({ reuseFix: true });
    }
  });

  window.addEventListener("resize", resizeCanvas);
  if (window.speechSynthesis) {
    window.speechSynthesis.addEventListener("voiceschanged", () => {});
  }

  resizeCanvas();
  seedParticles();
  tickClock();
  window.setInterval(tickClock, 15000);
  window.setInterval(() => {
    if (document.visibilityState === "visible" && state.lastFix) {
      boot({ reuseFix: true });
    }
  }, 10 * 60 * 1000);

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    drawAtmosphere();
  }
  boot();
})();
