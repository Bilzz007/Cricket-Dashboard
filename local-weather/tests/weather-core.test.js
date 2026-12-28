const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const core = require("../weather-core.js");

describe("weather conditions", () => {
  it("maps known weather codes to labels and moods", () => {
    assert.deepEqual(core.weatherInfo(0), { label: "Clear sky", mood: "clear" });
    assert.equal(core.weatherInfo(61).mood, "rain");
    assert.equal(core.weatherInfo(95).label, "Thunderstorm");
  });

  it("falls back when a weather code is unknown", () => {
    assert.equal(core.weatherInfo(1234).label, "Current conditions");
  });

  it("chooses day and night moods from the weather code", () => {
    assert.equal(core.moodFor(0, 1), "day-clear");
    assert.equal(core.moodFor(0, 0), "night");
    assert.equal(core.moodFor(63, 1), "rain");
    assert.equal(core.moodFor(71, 0), "snow");
  });
});

describe("units and greetings", () => {
  it("uses Fahrenheit only for countries that expect it", () => {
    assert.equal(core.unitsForCountry("AE").temp, "celsius");
    assert.equal(core.unitsForCountry("us").temp, "fahrenheit");
    assert.equal(core.unitsForCountry("").tempLabel, "C");
  });

  it("greets from the local hour, including after midnight", () => {
    assert.equal(core.greetingForHour(8), "Good morning");
    assert.equal(core.greetingForHour(15), "Good afternoon");
    assert.equal(core.greetingForHour(19), "Good evening");
    assert.equal(core.greetingForHour(0), "Good evening");
  });
});

describe("display formatting", () => {
  it("formats sunrise and sunset stamps", () => {
    assert.equal(core.formatHourStamp("2026-12-29T07:03"), "7:03 AM");
    assert.equal(core.formatHourStamp("2026-12-29T17:38"), "5:38 PM");
    assert.equal(core.formatHourStamp(""), "");
    assert.equal(core.formatHourStamp("bad"), "");
  });

  it("labels UV and visibility, and rejects missing values", () => {
    assert.equal(core.uvLabel(5), "5.0 Moderate");
    assert.equal(core.uvLabel(undefined), "--");
    assert.equal(core.formatVisibility(25400, core.unitsForCountry("AE")), "25.4 km");
    assert.equal(core.formatVisibility(1609.34, core.unitsForCountry("US")), "1.0 mi");
    assert.equal(core.formatVisibility(null, core.unitsForCountry("AE")), "--");
    assert.equal(core.formatVisibility(undefined, core.unitsForCountry("AE")), "--");
    assert.equal(core.uvLabel(null), "--");
  });

  it("turns wind degrees into short and spoken directions", () => {
    assert.equal(core.windCardinal(90), "E");
    assert.equal(core.windSpoken(90), "east");
    assert.equal(core.windCardinal(0), "N");
  });

  it("picks a weather glyph for day, night, rain, and storms", () => {
    assert.equal(core.glyphFor(0, 1), "sun");
    assert.equal(core.glyphFor(0, 0), "moon");
    assert.equal(core.glyphFor(63, 1), "rain");
    assert.equal(core.glyphSymbol("moon"), "☾");
  });
});

describe("forecast helpers", () => {
  const weather = {
    current: {
      time: "2026-12-29T00:15",
      temperature_2m: 18.2,
      apparent_temperature: 19.1,
      weather_code: 0,
      wind_speed_10m: 5.4,
      wind_direction_10m: 90,
    },
    hourly: {
      time: [
        "2026-12-28T23:00",
        "2026-12-29T00:00",
        "2026-12-29T01:00",
        "2026-12-29T02:00",
      ],
      temperature_2m: [17, 18, 18, 17],
      weather_code: [0, 0, 1, 2],
      precipitation_probability: [0, 0, 10, 20],
    },
    daily: {
      precipitation_probability_max: [0],
      sunrise: ["2026-12-29T07:03"],
      sunset: ["2026-12-29T17:38"],
    },
  };

  it("keeps only the upcoming hours", () => {
    const hours = core.nextHours(weather, 6);
    assert.equal(hours.length, 3);
    assert.equal(hours[0].label, "12 AM");
    assert.equal(hours[2].condition, "Partly cloudy");
  });

  it("builds a spoken briefing with place, rain, and sun times", () => {
    const line = core.buildBriefing(
      "Dubai, United Arab Emirates",
      weather,
      core.unitsForCountry("AE"),
      0
    );
    assert.match(line, /^Good evening\./);
    assert.match(line, /Dubai is clear sky, 18 degrees/);
    assert.match(line, /from the east/);
    assert.match(line, /No rain is expected today/);
    assert.match(line, /Sunrise 7:03 AM, sunset 5:38 PM/);
  });

  it("does not invent hourly rows when forecast data is missing", () => {
    assert.deepEqual(core.nextHours({}, 6), []);
  });

  it("splits a long briefing into speakable audio chunks", () => {
    const chunks = core.chunkSpeech(
      "Good evening. Dubai is clear sky, 18 degrees, and feels like 19 degrees. Wind is 5 kilometers per hour from the east. No rain is expected today.",
      80
    );
    assert.ok(chunks.length >= 2);
    assert.ok(chunks.every((chunk) => chunk.length <= 80));
    assert.equal(core.chunkSpeech("", 80).length, 0);
  });
});
