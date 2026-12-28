(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.WeatherCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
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

  function weatherInfo(code) {
    return WMO[code] || { label: "Current conditions", mood: "cloud" };
  }

  function metricUnits() {
    return {
      temp: "celsius",
      wind: "kmh",
      tempLabel: "C",
      windLabel: "km/h",
      spokenWind: "kilometers per hour",
    };
  }

  function imperialUnits() {
    return {
      temp: "fahrenheit",
      wind: "mph",
      tempLabel: "F",
      windLabel: "mph",
      spokenWind: "miles per hour",
    };
  }

  function unitsForCountry(countryCode) {
    return FAHRENHEIT_COUNTRIES.has(String(countryCode || "").toUpperCase())
      ? imperialUnits()
      : metricUnits();
  }

  function greetingForHour(hour) {
    const value = Number(hour);
    if (value >= 5 && value < 12) return "Good morning";
    if (value >= 12 && value < 17) return "Good afternoon";
    return "Good evening";
  }

  function formatHourStamp(stamp) {
    if (!stamp) return "";
    const hour = Number(String(stamp).slice(11, 13));
    const minute = String(stamp).slice(14, 16);
    if (!Number.isFinite(hour) || minute.length !== 2) return "";
    const suffix = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minute} ${suffix}`;
  }

  function glyphFor(code, isDay) {
    if (code >= 95) return "storm";
    if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return "snow";
    if (code >= 51) return "rain";
    if (code === 45 || code === 48) return "fog";
    if (code >= 2) return "cloud";
    return isDay ? "sun" : "moon";
  }

  function glyphSymbol(kind) {
    return (
      {
        storm: "⚡",
        snow: "❄",
        rain: "☂",
        fog: "〰",
        cloud: "☁",
        sun: "☀",
        moon: "☾",
      }[kind] || ""
    );
  }

  function uvLabel(value) {
    if (value == null || value === "") return "--";
    const uv = Number(value);
    if (!Number.isFinite(uv)) return "--";
    if (uv < 3) return `${uv.toFixed(1)} Low`;
    if (uv < 6) return `${uv.toFixed(1)} Moderate`;
    if (uv < 8) return `${uv.toFixed(1)} High`;
    if (uv < 11) return `${uv.toFixed(1)} Very high`;
    return `${uv.toFixed(1)} Extreme`;
  }

  function formatVisibility(meters, units) {
    if (meters == null || meters === "") return "--";
    const value = Number(meters);
    if (!Number.isFinite(value)) return "--";
    if (units && units.temp === "fahrenheit") {
      return `${(value / 1609.34).toFixed(1)} mi`;
    }
    return `${(value / 1000).toFixed(1)} km`;
  }

  function windCardinal(degrees) {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round(Number(degrees) / 45) % 8];
  }

  function windSpoken(degrees) {
    const dirs = [
      "north",
      "northeast",
      "east",
      "southeast",
      "south",
      "southwest",
      "west",
      "northwest",
    ];
    return dirs[Math.round(Number(degrees) / 45) % 8];
  }

  function round(value) {
    return Math.round(Number(value));
  }

  function nextHours(weather, limit) {
    const times = weather?.hourly?.time || [];
    const temps = weather?.hourly?.temperature_2m || [];
    const codes = weather?.hourly?.weather_code || [];
    const rain = weather?.hourly?.precipitation_probability || [];
    const currentHour = String(weather?.current?.time || "").slice(0, 13);
    const items = [];
    const max = limit || 6;

    for (let i = 0; i < times.length && items.length < max; i += 1) {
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

  function moodFor(code, isDay) {
    const info = weatherInfo(code);
    if (info.mood === "clear") return isDay ? "day-clear" : "night";
    if (info.mood === "storm") return "storm";
    if (info.mood === "rain") return "rain";
    if (info.mood === "snow") return "snow";
    return isDay ? "day-clear" : "night";
  }

  function chunkSpeech(text, maxLength) {
    const limit = maxLength || 160;
    const source = String(text || "").trim();
    if (!source) return [];
    const sentences = source.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [source];
    const chunks = [];
    let current = "";

    for (const sentence of sentences) {
      const piece = sentence.trim();
      if (!piece) continue;
      if ((current + " " + piece).trim().length <= limit) {
        current = (current + " " + piece).trim();
      } else {
        if (current) chunks.push(current);
        if (piece.length <= limit) {
          current = piece;
        } else {
          for (let i = 0; i < piece.length; i += limit) {
            chunks.push(piece.slice(i, i + limit));
          }
          current = "";
        }
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function buildBriefing(place, weather, units, hour) {
    const current = weather.current;
    const info = weatherInfo(current.weather_code);
    const city = String(place || "your location").split(",")[0];
    const rainChance = weather.daily?.precipitation_probability_max?.[0];
    const rainLine =
      rainChance == null
        ? ""
        : rainChance === 0
          ? " No rain is expected today."
          : ` Chance of rain today is ${rainChance} percent.`;
    const sunrise = formatHourStamp(weather.daily?.sunrise?.[0]);
    const sunset = formatHourStamp(weather.daily?.sunset?.[0]);
    const sunLine = sunrise && sunset ? ` Sunrise ${sunrise}, sunset ${sunset}.` : "";

    return `${greetingForHour(hour)}. ${city} is ${info.label.toLowerCase()}, ${round(current.temperature_2m)} degrees, and feels like ${round(current.apparent_temperature)} degrees. Wind is ${round(current.wind_speed_10m)} ${units.spokenWind} from the ${windSpoken(current.wind_direction_10m)}.${rainLine}${sunLine}`;
  }

  return {
    weatherInfo,
    unitsForCountry,
    greetingForHour,
    formatHourStamp,
    glyphFor,
    glyphSymbol,
    uvLabel,
    formatVisibility,
    windCardinal,
    windSpoken,
    nextHours,
    moodFor,
    buildBriefing,
    chunkSpeech,
    round,
  };
});
