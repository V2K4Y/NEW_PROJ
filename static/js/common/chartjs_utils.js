function getDateFormatFromDateUnit(date_unit) {
    if(date_unit == 'year')  return 'YYYY';
    if(date_unit == 'month') return 'MMM YYYY';
    if(date_unit == 'day')   return 'MMM D';
    if(date_unit == 'hour')  return 'MMM D, h:mm A';
}
