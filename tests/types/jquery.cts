import $ = require('jquery')
import adapter = require('@shellrent/tick-tock-picker/jquery')
adapter.registerJQueryPlugins($)
$('#range').tickTockDateRangePicker('update', { startDate: null, endDate: null })
