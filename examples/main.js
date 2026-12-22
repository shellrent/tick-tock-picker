// Demo of the requirement matrix (#4, #26): one form per scenario. Submitting a form shows
// its FormData, which must be exactly the text of the fields; Reset runs the native reset.
// The page reads locale and theme from the query string and rebuilds itself when they change.
import './style.css'
import { Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker, init } from '../js/index.esm.js'

const COMPONENTS = { Calendar, DatePicker, DateRangePicker, TimePicker, TimeRangePicker }
const THEMES = {
  default: () => import('../scss/tick-tock-picker.scss'),
  'default-rtl': () => import('../scss/tick-tock-picker.rtl.scss'),
  bootstrap: () => import('../scss/themes/bootstrap/bootstrap.scss'),
  'bootstrap-rtl': () => import('../scss/themes/bootstrap/bootstrap.rtl.scss')
}
const query = new URLSearchParams(location.search)
const settings = {
  locale: query.get('locale') || 'it-IT',
  theme: Object.hasOwn(THEMES, query.get('theme')) ? query.get('theme') : 'default',
  scheme: query.get('scheme') || 'light'
}
await THEMES[settings.theme]()
document.documentElement.dir = settings.theme.endsWith('-rtl') ? 'rtl' : 'ltr'
document.documentElement.lang = settings.locale
document.getElementById('demo').dataset.tickTockTheme = settings.scheme
document.body.dataset.scheme = settings.scheme

// Presets computed from today when the popup opens (#21).
const ranges = {
  Oggi: today => [today, today],
  'Ultimi 7 giorni': today => [today.add({ days: -6 }), today],
  'Questo mese': today => [today.startOf('month'), today.endOf('month')],
  'Mese scorso': today => [today.add({ months: -1 }).startOf('month'), today.add({ months: -1 }).endOf('month')]
}

// A field: one picker with its labels. `names` are the form names of its inputs.
const date = (label, format, config = {}) => ({ component: 'DatePicker', labels: [label], names: [slug(label)], config: { format, ...config } })
const range = (label, format, config = {}) => ({
  component: 'DateRangePicker', labels: [`${label} dal`, `${label} al`], names: [`${slug(label)}-dal`, `${slug(label)}-al`], config: { format, ...config }
})
const time = (label, format, config = {}) => ({ component: 'TimePicker', labels: [label], names: [slug(label)], config: { format, ...config } })
const timeRange = (label, format, config = {}) => ({
  component: 'TimeRangePicker', labels: [`${label} dalle`, `${label} alle`], names: [`${slug(label)}-dalle`, `${slug(label)}-alle`], config: { format, ...config }
})
function slug(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const SCENARIOS = [
  {
    id: 'date-formats',
    title: 'Formati di data',
    text: 'Gli stessi giorni in ogni formato richiesto. Il testo digitato è accettato solo nel formato del campo (#10).',
    fields: [
      date('Y-m-d', 'Y-m-d', { date: '2026-12-31' }),
      date('d/m/Y', 'd/m/Y', { date: '2026-12-31' }),
      date('m/d/Y', 'm/d/Y', { date: '2026-12-31' }),
      date('M d Y', 'M d Y', { date: '2026-12-31' }),
      date('d M Y', 'd M Y', { date: '2026-12-31' }),
      range('Intervallo d/m/Y', 'd/m/Y', { startDate: '2026-12-01', endDate: '2026-12-31', ranges })
    ]
  },
  {
    id: 'datetime-formats',
    title: 'Data e ora',
    text: 'I token orari del formato attivano la scelta dell’ora; "datetime" usa il formato della lingua. Un giorno scelto senza orario riceve defaultTime (#15).',
    fields: [
      date('d/m/Y H:i', 'd/m/Y H:i', { date: '2026-12-31 08:24:00' }),
      date('Y-m-d H:i:s', 'Y-m-d H:i:s', { date: '2026-12-31 08:24:59' }),
      date('m/d/Y h:i A', 'm/d/Y h:i A', { date: '2026-12-31 20:24:00' }),
      date('datetime con defaultTime 09:00', 'datetime', { defaultTime: '09:00:00' }),
      range('Intervallo con orario', 'd/m/Y H.i', { startDate: '2026-12-01 08:00:00', endDate: '2026-12-31 18:00:00' })
    ]
  },
  {
    id: 'time-formats',
    title: 'Formati orari',
    text: 'Il formato decide colonne e ciclo 12/24 ore; minutes filtra i valori offerti (#14).',
    fields: [
      time('H:i:s', 'H:i:s', { time: '08:24:59' }),
      time('H.i.s', 'H.i.s', { time: '08:24:59' }),
      time('H:i', 'H:i', { time: '08:24:00' }),
      time('H.i', 'H.i', { time: '08:24:00' }),
      time('h:i A', 'h:i A', { time: '20:24:00' }),
      time('Quarti d’ora', 'H:i', { time: '08:15:00', minutes: [0, 15, 30, 45] }),
      time('Inline select', 'H:i', { time: '09:30:00', type: 'inline', variant: 'select' })
    ]
  },
  {
    id: 'time-ranges',
    title: 'Orari dalle/alle',
    text: 'Due orari in un campo; con allowOvernight la fine può cadere il giorno dopo. maxRange limita la durata (#16, #21).',
    fields: [
      timeRange('Turno di notte', 'H:i', { startTime: '22:00:00', endTime: '06:00:00', allowOvernight: true }),
      timeRange('Al massimo 4 ore', 'H:i', { startTime: '09:00:00', endTime: '12:30:00', maxRange: '04:00:00', minutes: [0, 30] })
    ]
  },
  {
    id: 'periods',
    title: 'Settimane, mesi, trimestri e anni',
    text: 'Ogni periodo con un formato del proprio tipo; le settimane sono ISO e partono dal lunedì (#13).',
    fields: [
      date('Mese m/Y', 'm/Y', { selectionType: 'month', date: '2026-12' }),
      date('Mese Y-m', 'Y-m', { selectionType: 'month', date: '2026-12' }),
      date('Mese M Y', 'M Y', { selectionType: 'month', date: '2026-12' }),
      date('Anno Y', 'Y', { selectionType: 'year', date: '2026' }),
      date('Settimana o-\\WW', 'o-\\WW', { selectionType: 'week', date: '2026-W45' }),
      date('Settimana \\WW o', '\\WW o', { selectionType: 'week', date: '2026-W45', showWeekNumber: true }),
      date('Trimestre Y-\\Qq', 'Y-\\Qq', { selectionType: 'quarter', date: '2026-Q4' }),
      date('Trimestre \\Qq Y', '\\Qq Y', { selectionType: 'quarter', date: '2026-Q4' }),
      range('Mesi', 'm/Y', { selectionType: 'month', startDate: '2026-10', endDate: '2026-12' })
    ]
  },
  {
    id: 'defaults',
    title: 'Formati di default e input rigoroso',
    text: 'Senza format: d/m/Y e H:i in italiano, m/d/Y e h:i A in en-US, Y-m-d e H:i:s nelle altre lingue. Provare a digitare 1/2/2026 o 31/02/2026: il campo diventa invalido e il valore precedente resta (#10).',
    fields: [
      date('Data senza format', null, { date: '2026-12-25' }),
      date('Data e ora "datetime"', 'datetime', { date: '2026-12-25 09:30:00' }),
      time('Orario senza format', null, { time: '09:30:00' }),
      date('Solo d/m/Y', 'd/m/Y', { date: '2026-02-01' })
    ]
  },
  {
    id: 'constraints',
    title: 'Vincoli e validazione',
    text: 'Limiti, domeniche disabilitate, intervalli di al massimo 7 giorni e campi obbligatori (#12, #19, #21). Un valore non disponibile blocca l’invio con un messaggio.',
    fields: [
      date('Dicembre 2026, no domeniche', 'd/m/Y', { minDate: '2026-12-01', maxDate: '2026-12-31', disabledDates: day => day.dayOfWeek === 7, calendarDate: '2026-12-01', date: '2026-12-15' }),
      range('Al massimo 7 giorni', 'd/m/Y', { maxRange: 7, startDate: '2026-12-07', endDate: '2026-12-13', ranges }),
      range('Ferie con giorni chiusi', 'd/m/Y', { disabledDates: [['2026-08-10', '2026-08-16']], allowDisabledInRange: true, startDate: '2026-08-03', endDate: '2026-08-21' }),
      date('Obbligatoria', 'd/m/Y', { required: true, date: '2026-12-01' }),
      date('Dalle 08:00', 'd/m/Y H:i', { minDate: '2026-12-01 08:00:00', date: '2026-12-01 08:30:00', hours: hour => hour >= 8 && hour <= 18 })
    ]
  },
  {
    id: 'daylight-saving',
    title: 'Giorni con il cambio dell’ora',
    text: 'In Europe/Rome le 02:30 del 29/03/2026 non esistono e quelle del 25/10/2026 si ripetono: il valore resta quello scelto, nel campo e nel form (#15).',
    fields: [
      date('Ora legale', 'd/m/Y H:i', { date: '2026-03-29 02:30:00' }),
      date('Ora solare', 'd/m/Y H:i', { date: '2026-10-25 02:30:00' })
    ]
  }
]

// Server prefill (#11): inputs written in the page, enhanced through the Data API and init().
const PREFILL = `
  <div class="field">
    <label for="prefill-date">Data</label>
    <input type="text" id="prefill-date" name="data" value="31/12/2026" required data-tick-tock-toggle="date-picker" data-tick-tock-format="d/m/Y">
  </div>
  <div class="field">
    <label for="prefill-datetime">Data e ora</label>
    <input type="text" id="prefill-datetime" name="data-ora" value="31/12/2026 08:30" data-tick-tock-toggle="date-picker" data-tick-tock-format="d/m/Y H:i">
  </div>
  <div class="field wide" data-tick-tock-toggle="date-range-picker" data-tick-tock-format="d/m/Y">
    <label for="prefill-from">Dal</label><input type="text" id="prefill-from" name="dal" value="01/12/2026">
    <label for="prefill-to">Al</label><input type="text" id="prefill-to" name="al" value="31/12/2026">
  </div>
  <div class="field">
    <label for="prefill-time">Ora</label>
    <input type="text" id="prefill-time" name="ora" value="08:30" data-tick-tock-toggle="time-picker" data-tick-tock-format="H:i">
  </div>
  <div class="field wide" data-tick-tock-toggle="time-range-picker" data-tick-tock-format="H:i">
    <label for="prefill-start">Dalle</label><input type="text" id="prefill-start" name="dalle" value="08:30">
    <label for="prefill-end">Alle</label><input type="text" id="prefill-end" name="alle" value="17:45">
  </div>`

const pickers = []
const container = document.getElementById('scenarios')
const index = document.getElementById('index')

const createSection = ({ id, title, text }) => {
  const section = document.createElement('section')
  section.id = id
  section.dataset.scenario = id
  section.setAttribute('aria-labelledby', `${id}-title`)
  section.innerHTML = `<h2 id="${id}-title">${title}</h2><p>${text}</p>
    <form>
      <div class="fields"></div>
      <div class="actions"><button type="submit">Invia</button><button type="reset">Reimposta</button></div>
    </form>
    <output class="form-data" aria-live="polite" data-form-data></output>`
  container.append(section)
  index.insertAdjacentHTML('beforeend', `<li><a href="#${id}">${title}</a></li>`)
  return section
}

for (const scenario of SCENARIOS) {
  const section = createSection(scenario)
  const fields = section.querySelector('.fields')
  for (const [position, { component, labels, names, config }] of scenario.fields.entries()) {
    const field = document.createElement('div')
    field.className = labels.length === 2 ? 'field wide' : 'field'
    const ids = labels.map((_, side) => `${scenario.id}-${position}-${side}`)
    field.innerHTML = `<div class="labels">${labels.map((label, side) => `<label for="${ids[side]}">${label}</label>`).join('')}</div><div class="host"></div>`
    fields.append(field)
    const identity = labels.length === 2 ?
      { startInputId: ids[0], endInputId: ids[1], startName: names[0], endName: names[1] } :
      { inputId: ids[0], name: names[0] }
    const options = { locale: settings.locale, ...identity, ...config }
    if (options.format === null) {
      delete options.format
    }
    pickers.push(new COMPONENTS[component](field.querySelector('.host'), options))
  }
}

const prefill = createSection({
  id: 'prefill',
  title: 'Precompilazione dal server',
  text: 'Input scritti nella pagina con il loro value: il picker li adotta con name, id e label, e il reset torna al valore del server (#11). Sono inizializzati con init(form) (#24).'
})
prefill.querySelector('.fields').innerHTML = PREFILL
for (const element of prefill.querySelectorAll('[data-tick-tock-toggle]')) {
  element.dataset.tickTockLocale = settings.locale
}
init(prefill.querySelector('form'))

const calendarSection = createSection({
  id: 'calendar',
  title: 'Calendario autonomo',
  text: 'Un Calendar senza campo: la selezione arriva con i suoi eventi e qui riempie un campo nascosto del form (#24).'
})
calendarSection.querySelector('.fields').innerHTML = '<div class="calendar-host"></div><input type="hidden" name="giorno">'
const calendarHost = calendarSection.querySelector('.calendar-host')
pickers.push(new Calendar(calendarHost, { locale: settings.locale, calendarDate: '2026-12-01', startDate: '2026-12-24' }))
calendarSection.querySelector('[name="giorno"]').value = '2026-12-24'
calendarHost.addEventListener(Calendar.eventName('startDateChange'), event => {
  calendarSection.querySelector('[name="giorno"]').value = event.date ? String(event.date) : ''
})

// Submit shows the FormData instead of leaving the page.
for (const form of container.querySelectorAll('form')) {
  form.addEventListener('submit', event => {
    event.preventDefault()
    const output = form.parentElement.querySelector('[data-form-data]')
    const rows = [...new FormData(form)].map(([name, value]) =>
      `<tr><th scope="row">${name}</th><td data-name="${name}">${value === '' ? '<em>(vuoto)</em>' : value}</td></tr>`)
    output.innerHTML = `<table><caption>FormData inviato</caption>${rows.join('')}</table>`
  })
  form.addEventListener('reset', () => {
    form.parentElement.querySelector('[data-form-data]').replaceChildren()
  })
}

// Locale and theme rebuild the page; the color scheme changes at once.
const settingsForm = document.getElementById('settings')
for (const [name, value] of Object.entries(settings)) {
  settingsForm.elements[name].value = value
}
settingsForm.addEventListener('change', event => {
  if (event.target.name === 'scheme') {
    document.getElementById('demo').dataset.tickTockTheme = event.target.value
    document.body.dataset.scheme = event.target.value
  }
  const next = new URLSearchParams(new FormData(settingsForm))
  history.replaceState(null, '', `?${next}${location.hash}`)
  if (event.target.name !== 'scheme') {
    location.reload()
  }
})

// A statement that starts with `import.meta` is a syntax error for CodeQL.
const hot = import.meta.hot
if (hot) {
  hot.dispose(() => {
    for (const picker of pickers) {
      picker.dispose()
    }
  })
}
