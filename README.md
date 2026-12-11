# ShiftSight

A warehouse staffing dashboard. Enter planned units, work rates and scheduled workers for each area, and ShiftSight shows how many workers each area needs each hour and which hours are short or overstaffed. It also shows a 7-day weather forecast and works offline on a phone.

**Live site:** <https://oliver-g-dev.github.io/shiftsight/>

Final web project for Web Technologies (FSCJ), December 2026, by Oliver. All data is made up.

![ShiftSight on a desktop browser](screenshots/desktop.png)

## Features

- **Input form:** planned units per hour, work rate and scheduled workers for Pick, Pack and Ship. Invalid boxes are highlighted.
- **Staffing calculator:** workers needed = planned units ÷ rate, rounded up.
- **Gap table and chart:** each hour is marked Short, OK or Over, and one chart compares planned units with staffed capacity.
- **Weather API:** a 7-day Open-Meteo forecast for Jacksonville, FL, with stormy, rainy, windy or very hot days flagged.
- **Saved plans and PWA:** plans are saved in `localStorage`, and the app can be installed on a phone and opened offline.

## Technologies used

- HTML, CSS (Flexbox, Grid, media queries) and vanilla JavaScript
- Fetch API with `async/await`
- [Open-Meteo API](https://open-meteo.com/) for the weather (free, no API key)
- [Chart.js](https://www.chartjs.org/) for the chart
- `localStorage`, a web app manifest and a service worker
- GitHub Pages for hosting

## Setup

1. Download or clone this repository.
2. Open the folder in VS Code and run `index.html` with the **Live Server** extension. (Offline mode only works from a web server, not by double-clicking the file.)

To deploy on GitHub Pages: push the files to a public repository, go to **Settings → Pages**, choose branch **main** and folder **/ (root)**, and save. When you update the site, change `CACHE_NAME` in `sw.js` so phones get the new files.

## Credits

Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0). Charts by [Chart.js](https://www.chartjs.org/) (MIT License).
