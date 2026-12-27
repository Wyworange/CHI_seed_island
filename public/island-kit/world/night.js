/* Night comes to the islands when it comes to the visitor, from the clock on their own device.
   0 is day, 1 is night. Dusk takes an hour and a half, dawn too. Nothing about the rules changes.
   Add ?sky=night or ?sky=day to the address to hold one of them, for a picture or a test. */
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export function nightAt(hour) {
  return Math.max(ease((hour - 17.5) / 1.5), 1 - ease((hour - 5.5) / 1.5));
}
export function nightNow(date = new Date(), search = globalThis.location?.search ?? '') {
  const held = new URLSearchParams(search).get('sky');
  if (held === 'night') return 1;
  if (held === 'day') return 0;
  return nightAt(date.getHours() + date.getMinutes() / 60);
}
