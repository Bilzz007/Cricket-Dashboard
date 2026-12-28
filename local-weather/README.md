# Local Weather

A single-screen weather display. Open it, allow location if asked, and it reports the weather for where you are.

It shows only weather: place, conditions, temperature, feels-like, humidity, wind, today's range, UV, visibility, sunrise, sunset, rain chance, and the next few hours. Tap Hear briefing or the core to hear the weather. The spoken voice is a calm British male voice, delivered a little slower. On iPhone, the page plays the briefing as audio, so turn the volume up.

## Tests

```bash
npm test
```

The tests check weather formatting, missing forecast data, page structure, and that the hear button stays available for a tap. GitHub Actions runs the same suite on changes to this folder.

## Open locally

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:8000`.

Location works on `localhost` and on HTTPS. If precise location is declined, the page falls back to a network estimate of your area.

## Data

- Weather: [Open-Meteo](https://open-meteo.com/) (no API key)
- Place name: BigDataCloud reverse geocoding, with geocoding.sh as backup
- Network fallback: [ipwho.is](https://ipwho.is/), with GeoJS as backup
