// ShiftSight — app.js
// Plain JavaScript: one plan object, arrays, loops and simple functions. No frameworks.

// ---------- Settings ----------
const SHIFT_HOURS = 10;
const WEATHER_PLACE = { name: 'Jacksonville, FL', lat: 30.33, lon: -81.66 };
const WEATHER_LIMITS = { rain: 70, gusts: 30, heat: 95 }; // flag a day at or above these

// ---------- Sample data (made up) ----------
const SAMPLE_PLAN = {
  name: 'Night shift (sample)',
  startHour: 18,
  areas: [
    { name: 'Pick', rate: 120, scheduled: 20, volume: [1900, 2200, 2500, 2650, 2400, 2300, 2100, 2550, 2700, 2200] },
    { name: 'Pack', rate: 95, scheduled: 14, volume: [1100, 1250, 1400, 1450, 1300, 1250, 1150, 1350, 1500, 1200] },
    { name: 'Ship', rate: 210, scheduled: 6, volume: [900, 1000, 1150, 1300, 1350, 1250, 1100, 1200, 1400, 1500] },
  ],
};

// ---------- App state ----------
let plan = loadCurrentPlan(); // the plan on screen
let chart = null;             // the Chart.js chart, created once
let chartArea = 0;            // which area the chart shows (0 = Pick, 1 = Pack, 2 = Ship)
let badInputs = 0;            // how many boxes have invalid numbers

// ---------- Small helpers ----------

// Makes a separate copy of a plan, so changing the copy doesn't change the original.
function copyPlan(original) {
  const newPlan = { name: original.name, startHour: original.startHour, areas: [] };
  for (let a = 0; a < original.areas.length; a++) {
    const area = original.areas[a];
    newPlan.areas.push({
      name: area.name,
      rate: area.rate,
      scheduled: area.scheduled,
      volume: area.volume.slice(), // slice() copies the array
    });
  }
  return newPlan;
}

// 7 → "07"
function twoDigits(number) {
  if (number < 10) {
    return '0' + number;
  }
  return String(number);
}

// Hour 0 of the shift → "18:00" when the shift starts at 18:00
function hourLabel(h) {
  const hour = (plan.startHour + h) % 24;
  return twoDigits(hour) + ':00';
}

// Stops typed text like <b> from becoming real HTML on the page.
function escapeHTML(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// ---------- Staffing calculator ----------

// Workers needed = planned units ÷ rate, rounded up.
function workersNeeded(units, rate) {
  if (units <= 0 || rate <= 0) {
    return 0;
  }
  return Math.ceil(units / rate);
}

// Gap = scheduled − needed. Negative means short.
function gapInfo(gap) {
  if (gap < 0) {
    return { text: 'Short ' + Math.abs(gap), css: 'short', symbol: '▼' };
  }
  if (gap > 0) {
    return { text: 'Over ' + gap, css: 'over', symbol: '▲' };
  }
  return { text: 'OK', css: 'ok', symbol: '✓' };
}

// Builds one result per area: workers needed and the gap for every hour.
function calculate() {
  const results = [];
  for (let a = 0; a < plan.areas.length; a++) {
    const area = plan.areas[a];
    const needed = [];
    const gaps = [];
    for (let h = 0; h < SHIFT_HOURS; h++) {
      const workers = workersNeeded(area.volume[h], area.rate);
      needed.push(workers);
      gaps.push(area.scheduled - workers);
    }
    results.push({ name: area.name, scheduled: area.scheduled, needed: needed, gaps: gaps });
  }
  return results;
}

// ---------- Input form ----------

// Draws the form boxes from the plan object.
function buildForm() {
  document.getElementById('shift-name').value = plan.name;
  document.getElementById('start-hour').value = plan.startHour;

  // Areas table: rate and workers scheduled
  let rows = '';
  for (let a = 0; a < plan.areas.length; a++) {
    const area = plan.areas[a];
    rows += `
      <tr>
        <th scope="row">${area.name}</th>
        <td><input type="number" id="rate-${a}" min="1" step="1" inputmode="numeric"
             value="${area.rate}" aria-label="${area.name} rate"></td>
        <td><input type="number" id="scheduled-${a}" min="0" step="1" inputmode="numeric"
             value="${area.scheduled}" aria-label="${area.name} workers scheduled"></td>
      </tr>`;
  }
  document.getElementById('areas-body').innerHTML = rows;

  // Volume grid: one row per area, one box per hour
  let html = '<thead><tr><th scope="col">Area</th>';
  for (let h = 0; h < SHIFT_HOURS; h++) {
    html += `<th scope="col" id="hour-${h}">${hourLabel(h)}</th>`;
  }
  html += '</tr></thead><tbody>';

  for (let a = 0; a < plan.areas.length; a++) {
    const area = plan.areas[a];
    html += `<tr><th scope="row">${area.name}</th>`;
    for (let h = 0; h < SHIFT_HOURS; h++) {
      let value = area.volume[h];
      if (value === 0) {
        value = ''; // show an empty box instead of 0
      }
      html += `<td><input type="number" id="vol-${a}-${h}" min="0" step="10" inputmode="numeric"
               value="${value}" placeholder="0" aria-label="${area.name} units at ${hourLabel(h)}"></td>`;
    }
    html += '</tr>';
  }
  html += '</tbody>';
  document.getElementById('volume-table').innerHTML = html;
}

// Reads one number box. Returns the number, or null if the box is invalid.
function readNumber(id, min, blankIsZero) {
  const input = document.getElementById(id);
  const value = Number(input.value);
  let ok = Number.isInteger(value) && value >= min;
  if (input.value === '') {
    ok = blankIsZero;
  }

  if (ok) {
    input.classList.remove('invalid');
    input.setAttribute('aria-invalid', 'false');
    return value; // a blank box gives Number('') = 0
  }
  input.classList.add('invalid');
  input.setAttribute('aria-invalid', 'true');
  badInputs++;
  return null;
}

// Copies the form into the plan object. Invalid boxes are skipped,
// so the plan always keeps its last good numbers.
function readForm() {
  badInputs = 0;
  plan.name = document.getElementById('shift-name').value.trim();
  if (plan.name === '') {
    plan.name = 'Untitled shift';
  }
  plan.startHour = Number(document.getElementById('start-hour').value);

  for (let a = 0; a < plan.areas.length; a++) {
    const area = plan.areas[a];

    const rate = readNumber('rate-' + a, 1, false);
    if (rate !== null) {
      area.rate = rate;
    }
    const scheduled = readNumber('scheduled-' + a, 0, false);
    if (scheduled !== null) {
      area.scheduled = scheduled;
    }
    for (let h = 0; h < SHIFT_HOURS; h++) {
      const units = readNumber('vol-' + a + '-' + h, 0, true);
      if (units !== null) {
        area.volume[h] = units;
      }
    }
  }

  const error = document.getElementById('form-error');
  if (badInputs === 0) {
    error.textContent = '';
  } else if (badInputs === 1) {
    error.textContent = 'Fix the highlighted box: use a whole number (rate 1 or more, others 0 or more).';
  } else {
    error.textContent = `Fix the ${badInputs} highlighted boxes: use whole numbers (rate 1 or more, others 0 or more).`;
  }
}

// ---------- Gap table ----------
function renderGaps(results) {
  // Header row: the hours
  let html = '<thead><tr><th scope="col">Area</th>';
  for (let h = 0; h < SHIFT_HOURS; h++) {
    html += `<th scope="col">${hourLabel(h)}</th>`;
  }
  html += '</tr></thead><tbody>';

  // One row per area, one Short/OK/Over cell per hour
  for (let a = 0; a < results.length; a++) {
    const result = results[a];
    html += `<tr><th scope="row">${result.name}<small>has ${result.scheduled}</small></th>`;
    for (let h = 0; h < SHIFT_HOURS; h++) {
      const info = gapInfo(result.gaps[h]);
      html += `<td><span class="tag ${info.css}" title="Needs ${result.needed[h]}, has ${result.scheduled}">
               <span aria-hidden="true">${info.symbol}</span> ${info.text}</span></td>`;
    }
    html += '</tr>';
  }
  html += '</tbody>';

  // Last row: total workers short in each hour
  const shortByHour = [];
  for (let h = 0; h < SHIFT_HOURS; h++) {
    let total = 0;
    for (let a = 0; a < results.length; a++) {
      if (results[a].gaps[h] < 0) {
        total += Math.abs(results[a].gaps[h]);
      }
    }
    shortByHour.push(total);
  }

  html += '<tfoot><tr><th scope="row">Workers short</th>';
  for (let h = 0; h < SHIFT_HOURS; h++) {
    if (shortByHour[h] === 0) {
      html += '<td>–</td>';
    } else {
      html += `<td>${shortByHour[h]}</td>`;
    }
  }
  html += '</tr></tfoot>';
  document.getElementById('gap-table').innerHTML = html;

  // Summary sentence: find the worst hour
  let worstHour = 0;
  for (let h = 1; h < SHIFT_HOURS; h++) {
    if (shortByHour[h] > shortByHour[worstHour]) {
      worstHour = h;
    }
  }
  const worst = shortByHour[worstHour];
  const summary = document.getElementById('summary');

  if (worst === 0) {
    summary.textContent = 'Every area is covered every hour.';
    summary.className = 'summary ok';
    return;
  }

  // List the short areas in that hour, like "Pick 3, Pack 2"
  let who = '';
  for (let a = 0; a < results.length; a++) {
    const gap = results[a].gaps[worstHour];
    if (gap < 0) {
      if (who !== '') {
        who += ', ';
      }
      who += results[a].name + ' ' + Math.abs(gap);
    }
  }
  let word = 'workers';
  if (worst === 1) {
    word = 'worker';
  }
  summary.textContent = `Short ${worst} ${word} at ${hourLabel(worstHour)} (${who}).`;
  summary.className = 'summary short';
}

// Shown instead of the results while the form has invalid boxes.
function showFixMessage() {
  const summary = document.getElementById('summary');
  summary.textContent = 'Fix the highlighted boxes to see the staffing gaps.';
  summary.className = 'summary';
  document.getElementById('gap-table').innerHTML = '';
  document.getElementById('chart-box').hidden = true; // hide the old chart so it can't mislead
  document.getElementById('chart-note').textContent = 'Fix the highlighted boxes to see the chart.';
}

// ---------- Chart: planned units vs. staffed capacity for one area ----------
function renderChart() {
  const note = document.getElementById('chart-note');
  document.getElementById('chart-box').hidden = false; // numbers are valid again, so show the chart
  if (typeof Chart === 'undefined') {
    note.textContent = 'The chart needs an internet connection the first time you open ShiftSight.';
    return;
  }

  const area = plan.areas[chartArea];
  const labels = [];
  const capacity = [];
  let shortHours = 0;
  for (let h = 0; h < SHIFT_HOURS; h++) {
    labels.push(hourLabel(h));
    capacity.push(area.scheduled * area.rate);
    if (area.volume[h] > area.scheduled * area.rate) {
      shortHours++;
    }
  }

  if (chart === null) {
    // First time: create the chart
    chart = new Chart(document.getElementById('chart'), {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          { label: 'Planned units', data: area.volume, borderColor: '#257de0', backgroundColor: '#257de0' },
          { label: 'Staffed capacity', data: capacity, borderColor: '#f47230', borderDash: [6, 4] },
        ],
      },
      options: {
        maintainAspectRatio: false, // let the CSS set the height
        scales: { y: { beginAtZero: true } },
      },
    });
  } else {
    // After that: swap in the new numbers
    chart.data.labels = labels;
    chart.data.datasets[0].data = area.volume;
    chart.data.datasets[1].data = capacity;
    chart.update();
  }

  if (shortHours === 0) {
    note.textContent = `${area.name} has enough workers for planned volume every hour.`;
  } else {
    note.textContent = `Where the solid line is above the dashed line, ${area.name} is short. That happens in ${shortHours} of ${SHIFT_HOURS} hours.`;
  }
}

// ---------- Update everything after any change ----------
function update() {
  readForm();
  if (badInputs > 0) {
    showFixMessage(); // don't show results or save while numbers are wrong
    return;
  }
  const results = calculate();
  renderGaps(results);
  renderChart();
  localStorage.setItem('shiftsight-current', JSON.stringify(plan)); // keep work after a reload
}

// ---------- Saved plans (localStorage) ----------
function loadCurrentPlan() {
  const saved = localStorage.getItem('shiftsight-current');
  if (saved === null) {
    return copyPlan(SAMPLE_PLAN); // first visit: start with the sample
  }
  return JSON.parse(saved);
}

function getSavedPlans() {
  const saved = localStorage.getItem('shiftsight-plans');
  if (saved === null) {
    return [];
  }
  return JSON.parse(saved);
}

function setSavedPlans(list) {
  localStorage.setItem('shiftsight-plans', JSON.stringify(list));
}

function savePlan() {
  update();
  const status = document.getElementById('save-status');
  if (badInputs > 0) {
    status.textContent = 'Fix the highlighted boxes before saving.';
    return;
  }

  const list = getSavedPlans();
  const item = { savedAt: new Date().toISOString(), plan: copyPlan(plan) };

  // If a plan with the same name exists, replace it. Otherwise add a new one.
  let found = -1;
  for (let i = 0; i < list.length; i++) {
    if (list[i].plan.name === plan.name) {
      found = i;
    }
  }
  if (found >= 0) {
    list[found] = item;
  } else {
    list.push(item);
  }

  setSavedPlans(list);
  renderSaved();
  status.textContent = `Saved “${plan.name}”.`;
}

function openPlan(event) {
  const list = getSavedPlans();
  const index = Number(event.target.dataset.load);
  plan = copyPlan(list[index].plan);
  buildForm();
  update();
  document.getElementById('save-status').textContent = `Opened “${plan.name}”.`;
  document.getElementById('plan').scrollIntoView();
}

function deletePlan(event) {
  const list = getSavedPlans();
  const index = Number(event.target.dataset.delete);
  const name = list[index].plan.name;
  if (!confirm(`Delete “${name}”?`)) {
    return;
  }
  list.splice(index, 1); // remove 1 item at that position
  setSavedPlans(list);
  renderSaved();
  document.getElementById('save-status').textContent = `Deleted “${name}”.`;
}

function renderSaved() {
  const list = getSavedPlans();
  const ul = document.getElementById('saved-list');

  if (list.length === 0) {
    ul.innerHTML = '<li class="empty">No saved plans yet. Give the shift a name above, then select Save this plan.</li>';
    return;
  }

  let html = '';
  for (let i = 0; i < list.length; i++) {
    const when = new Date(list[i].savedAt).toLocaleString();
    html += `
      <li>
        <div><strong>${escapeHTML(list[i].plan.name)}</strong><small>Saved ${when}</small></div>
        <div class="buttons">
          <button type="button" class="btn" data-load="${i}">Open</button>
          <button type="button" class="btn btn-quiet" data-delete="${i}">Delete</button>
        </div>
      </li>`;
  }
  ul.innerHTML = html;

  // Connect the new buttons
  const openButtons = ul.querySelectorAll('[data-load]');
  for (let i = 0; i < openButtons.length; i++) {
    openButtons[i].addEventListener('click', openPlan);
  }
  const deleteButtons = ul.querySelectorAll('[data-delete]');
  for (let i = 0; i < deleteButtons.length; i++) {
    deleteButtons[i].addEventListener('click', deletePlan);
  }
}

// ---------- Weather (Open-Meteo API, free, no key) ----------
function describeWeather(code) {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 95) return 'Thunderstorms';
  return 'Mixed';
}

// Returns a list of warnings for one day, like ["Rain 85%", "Gusts 34 mph"]
function weatherFlags(day) {
  const flags = [];
  if (day.code >= 95) flags.push('Thunderstorms');
  if (day.rain >= WEATHER_LIMITS.rain) flags.push(`Rain ${day.rain}%`);
  if (day.gusts >= WEATHER_LIMITS.gusts) flags.push(`Gusts ${day.gusts} mph`);
  if (day.high >= WEATHER_LIMITS.heat) flags.push(`Heat ${day.high}°F`);
  return flags;
}

async function loadWeather() {
  const status = document.getElementById('weather-status');
  status.textContent = 'Loading forecast…';
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${WEATHER_PLACE.lat}&longitude=${WEATHER_PLACE.lon}` +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_gusts_10m_max' +
    '&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=7';

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Weather service error ' + response.status);
    }
    const data = await response.json();
    renderWeather(data.daily);
    status.textContent = '';
  } catch (error) {
    status.textContent = 'Could not load the forecast. Check your connection, then select Refresh.';
  }
}

function renderWeather(daily) {
  let html = '';
  for (let i = 0; i < daily.time.length; i++) {
    const day = {
      code: daily.weather_code[i],
      high: Math.round(daily.temperature_2m_max[i]),
      low: Math.round(daily.temperature_2m_min[i]),
      rain: daily.precipitation_probability_max[i],
      gusts: Math.round(daily.wind_gusts_10m_max[i]),
    };
    const flags = weatherFlags(day);
    const date = new Date(daily.time[i] + 'T12:00');
    const name = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

    let flagHTML = '';
    for (let f = 0; f < flags.length; f++) {
      flagHTML += `<span class="tag warn"><span aria-hidden="true">⚠</span> ${flags[f]}</span> `;
    }
    let css = '';
    if (flags.length > 0) {
      css = 'flagged';
    }

    html += `
      <li class="${css}">
        <strong>${name}</strong>
        <span>${describeWeather(day.code)}, ${day.high}° / ${day.low}°</span>
        <small>Rain ${day.rain}%, gusts ${day.gusts} mph</small>
        ${flagHTML}
      </li>`;
  }
  document.getElementById('forecast').innerHTML = html;
}

// ---------- Button and menu actions ----------
// Changes only the hour labels in the volume grid, so anything typed in the boxes stays.
function updateHourLabels() {
  for (let h = 0; h < SHIFT_HOURS; h++) {
    document.getElementById('hour-' + h).textContent = hourLabel(h);
    for (let a = 0; a < plan.areas.length; a++) {
      const box = document.getElementById('vol-' + a + '-' + h);
      box.setAttribute('aria-label', plan.areas[a].name + ' units at ' + hourLabel(h));
    }
  }
}

function changeStartTime() {
  update(); // reads the new start time (and checks every box)
  updateHourLabels();
}

function changeChartArea(event) {
  chartArea = Number(event.target.value);
  update(); // goes through the same invalid-input check as typing
}

function loadSample() {
  plan = copyPlan(SAMPLE_PLAN);
  buildForm();
  update();
}

function stopFormSubmit(event) {
  event.preventDefault(); // pressing Enter shouldn't reload the page
}

// ---------- Start the app ----------
function init() {
  // Start-time options: 00:00 to 23:00
  const startSelect = document.getElementById('start-hour');
  for (let h = 0; h < 24; h++) {
    startSelect.innerHTML += `<option value="${h}">${twoDigits(h)}:00</option>`;
  }

  // Chart area options: Pick, Pack, Ship
  const areaSelect = document.getElementById('chart-area');
  for (let a = 0; a < plan.areas.length; a++) {
    areaSelect.innerHTML += `<option value="${a}">${plan.areas[a].name}</option>`;
  }

  buildForm();
  update();
  renderSaved();
  document.getElementById('weather-place').textContent = WEATHER_PLACE.name;
  loadWeather();

  // Events
  document.getElementById('plan-form').addEventListener('input', update);
  document.getElementById('plan-form').addEventListener('submit', stopFormSubmit);
  document.getElementById('start-hour').addEventListener('change', changeStartTime);
  document.getElementById('chart-area').addEventListener('change', changeChartArea);
  document.getElementById('sample-btn').addEventListener('click', loadSample);
  document.getElementById('save-btn').addEventListener('click', savePlan);
  document.getElementById('weather-btn').addEventListener('click', loadWeather);

  // PWA: register the service worker so the app works offline
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
  }
}

init();
