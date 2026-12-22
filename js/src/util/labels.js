const en = {
  date: 'Date', startDate: 'Start date', endDate: 'End date', time: 'Time',
  startTime: 'Start time', endTime: 'End time', from: 'From', to: 'To',
  openDate: 'Choose date', openRange: 'Choose date range', openTime: 'Choose time', openTimeRange: 'Choose time range',
  clearDate: 'Clear date', clearRange: 'Clear date range', clearTime: 'Clear time', clearTimeRange: 'Clear time range',
  calendar: 'Calendar', week: 'Week', chooseMonth: 'Choose month', chooseYear: 'Choose year',
  nextMonth: 'Next month', nextYear: 'Next year', previousMonth: 'Previous month', previousYear: 'Previous year',
  nextDecade: 'Next ten years', previousDecade: 'Previous ten years',
  hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds', meridiem: 'AM/PM',
  cancel: 'Cancel', confirm: 'OK', today: 'Today',
  invalidDate: 'Enter a valid date, for example {format}.', invalidTime: 'Enter a valid time, for example {format}.',
  unavailableDate: 'The date or the range is not available.', unavailableTime: 'The time or the range is not available.',
  requiredDate: 'Select a date.', requiredTime: 'Select a time.', incompleteRange: 'Complete both dates in the range.',
  incompleteTimeRange: 'Complete both times in the range.', rangeTooLong: 'The range can last at most {max}.',
  rangeReversed: 'The end date must not be before the start date.', timeRangeReversed: 'The end time must not be before the start time.',
  resetBlocked: 'The configured reset value is not allowed by the current constraints.',
  format: 'Example format: {format}.',
  keyboardHelp: 'Use arrow keys to move, Home and End for the row, Page Up and Page Down for the previous or next period, Shift for a larger period, and Enter to select.'
}
const it = {
  date: 'Data', startDate: 'Data iniziale', endDate: 'Data finale', time: 'Ora',
  startTime: 'Ora iniziale', endTime: 'Ora finale', from: 'Dal', to: 'Al',
  openDate: 'Scegli una data', openRange: 'Scegli un intervallo di date', openTime: 'Scegli un orario', openTimeRange: 'Scegli un intervallo orario',
  clearDate: 'Cancella la data', clearRange: 'Cancella l’intervallo', clearTime: 'Cancella l’orario', clearTimeRange: 'Cancella l’intervallo orario',
  calendar: 'Calendario', week: 'Settimana', chooseMonth: 'Scegli il mese', chooseYear: 'Scegli l’anno',
  nextMonth: 'Mese successivo', nextYear: 'Anno successivo', previousMonth: 'Mese precedente', previousYear: 'Anno precedente',
  nextDecade: 'Dieci anni successivi', previousDecade: 'Dieci anni precedenti',
  hours: 'Ore', minutes: 'Minuti', seconds: 'Secondi', meridiem: 'AM/PM',
  cancel: 'Annulla', confirm: 'OK', today: 'Oggi',
  invalidDate: 'Inserisci una data valida, per esempio {format}.', invalidTime: 'Inserisci un orario valido, per esempio {format}.',
  unavailableDate: 'La data o l’intervallo non è disponibile.', unavailableTime: 'L’orario o l’intervallo non è disponibile.',
  requiredDate: 'Seleziona una data.', requiredTime: 'Seleziona un orario.', incompleteRange: 'Completa entrambe le date dell’intervallo.',
  incompleteTimeRange: 'Completa entrambi gli orari dell’intervallo.', rangeTooLong: 'L’intervallo può durare al massimo {max}.',
  rangeReversed: 'La data di fine non può precedere quella di inizio.', timeRangeReversed: 'L’orario di fine non può precedere quello di inizio.',
  resetBlocked: 'Il valore iniziale non è ammesso dai vincoli attuali.',
  format: 'Formato di esempio: {format}.',
  keyboardHelp: 'Usa le frecce per spostarti, Inizio e Fine per la riga, Pagina su e Pagina giù per il periodo precedente o successivo, Maiusc per un periodo più ampio e Invio per selezionare.'
}

export const getLabels = config => {
  const language = new Intl.DateTimeFormat(config.locale).resolvedOptions().locale.split('-')[0]
  return { ...en, ...(language === 'it' ? it : {}), ...config.labels }
}

export const label = (config, key, option) => (option && config[option]) ?? getLabels(config)[key]

/**
 * A duration in words for the messages (#21), from [unit, amount] pairs with the units of
 * Intl.NumberFormat (day, week, month, year, hour, minute, second): "7 giorni", "8 hours and 30 minutes".
 */
export const formatDuration = (locale, parts) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(parts
  .filter(([, amount]) => amount)
  .map(([unit, amount]) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(amount)))

export const validateLabels = config => {
  const labels = config.labels ?? {}
  for (const [key, value] of Object.entries(labels)) {
    if (!Object.hasOwn(en, key) || typeof value !== 'string' || !value.trim()) {
      throw new RangeError(`Invalid label "${key}".`)
    }
  }
  return { ...config, labels: { ...labels } }
}
