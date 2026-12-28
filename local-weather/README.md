# Local Weather

A single-screen weather display. Open it, allow location if asked, and it reports the weather for where you are.

It shows only weather: place, conditions, temperature, feels-like, humidity, wind, today's high and low, rain chance, and the next few hours. A short spoken briefing plays when the browser allows it. Tap the core or Hear briefing to hear it again.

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
