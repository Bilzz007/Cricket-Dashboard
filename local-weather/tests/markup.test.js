const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");

const requiredIds = [
  "sky",
  "status",
  "clock",
  "place",
  "condition",
  "temp",
  "briefing",
  "metrics",
  "feels",
  "humidity",
  "wind",
  "range",
  "uv",
  "visibility",
  "sunline",
  "glyph",
  "hours",
  "updated",
  "voiceBtn",
  "retryBtn",
  "refreshBtn",
  "reactorBtn",
  "atmosphere",
    "hearHint",
    "briefingAudio",
  ];

describe("page structure", () => {
  it("includes every element the weather screen reads", () => {
    for (const id of requiredIds) {
      assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
    }
  });

  it("loads weather logic before the screen script", () => {
    const coreAt = html.indexOf('src="weather-core.js"');
    const appAt = html.indexOf('src="app.js"');
    assert.ok(coreAt >= 0, "weather-core.js is not loaded");
    assert.ok(appAt > coreAt, "app.js must load after weather-core.js");
  });

  it("keeps the hear control available after weather loads", () => {
    assert.match(html, /id="voiceBtn"/);
    assert.match(html, /Hear briefing/);
    assert.match(app, /showHearControls\(true\)/);
    assert.match(app, /Tap Hear briefing to listen/);
  });

  it("starts speech from a tap, not from page load alone", () => {
    assert.match(app, /voiceBtn\.addEventListener\("click"/);
    assert.match(app, /reactorBtn\.addEventListener\("click"/);
    assert.match(app, /speechSynthesis\.speak/);
    assert.match(app, /libre-tts-nu\.vercel\.app\/api\/tts/);
    assert.match(app, /en-GB-RyanNeural/);
    assert.doesNotMatch(app, /en-US-EricNeural/);
    assert.match(app, /state\.utterance = utterance/);
    assert.match(app, /function isAppleMobile/);
    assert.match(app, /function playBriefingOnApple/);
    assert.match(app, /audio\.play\(\)/);
    assert.match(html, /playsinline/);
    assert.doesNotMatch(
      app,
      /armVoice\(/,
      "auto-speaking on load is blocked by browsers and hid the hear button"
    );
  });

  it("hides empty weather panels until readings exist", () => {
    assert.match(css, /\.metrics\[hidden\]/);
    assert.match(css, /\.voice-btn\[hidden\]/);
    assert.match(html, /id="metrics" hidden/);
  });
});
