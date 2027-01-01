// Day / night from the same clock the monitor's taskbar shows: real Indian Standard Time, whatever
// the visitor's own timezone is (device clock → Asia/Kolkata via Intl, no network call)
const NIGHT_FROM = 18 // 6 pm
const NIGHT_UNTIL = 6 // 6 am

const hourFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  hourCycle: 'h23',
})

export const isNightIST = (date = new Date()) => {
  const hour = Number(hourFormatter.format(date))
  return hour >= NIGHT_FROM || hour < NIGHT_UNTIL
}
