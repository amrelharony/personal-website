// Lays out one day of review for the 3D desk: which case goes in which tray.
// Plain numbers in, plain numbers out, so it can be tested without a browser.
const nice = (n, from = 1) => {
  let step = from;
  for (let i = 0; step < n; i++) step *= i % 3 === 1 ? 2.5 : 2; // 1, 2, 5, 10, 20, 50...
  return step;
};

export function planDay({ cases, minutes, exceptions, extra, hours }, maxTrays = 7, maxSheets = 120) {
  const count = Math.max(1, Math.round(cases / nice(cases / maxSheets)));
  const share = cases / count; // Cases each sheet stands for.
  const sheets = [];
  let clock = 0, used = 0;
  for (let i = 0; i < count; i++) {
    // Spread the exceptions evenly through the day.
    const heavy = Math.floor((i + 1) * exceptions / 100 + 1e-9) > Math.floor(i * exceptions / 100 + 1e-9);
    const length = share * (minutes + (heavy ? extra : 0)) / 60;
    // A case only counts as reviewed if it is finished inside the team's hours.
    const late = clock + length > hours + 1e-6;
    if (!late) used = clock + length;
    sheets.push({ heavy, late, length, start: late ? clock - used : clock });
    clock += length;
  }
  const over = clock - used;
  const longest = Math.max(...sheets.map(sheet => sheet.length));
  const teamTrays = unit => Math.ceil(hours / unit - 1e-6);
  // The last tray may be a little overfull, so a few stray minutes don't need a tray of their own.
  const lateTrays = unit => over > 1e-6 ? Math.max(1, Math.ceil(over / unit - .12)) : 0;
  const fits = unit => teamTrays(unit) + lateTrays(unit) <= maxTrays && unit >= longest;
  let unit = [.25, .5].find(fits);
  for (let n = 1; !unit; n = nice(n * 1.5)) if (fits(n)) unit = n;

  const team = teamTrays(unit), rest = lateTrays(unit);
  const trays = [
    ...Array.from({ length: team }, (_, i) => ({ late: false, until: Math.min((i + 1) * unit, hours), fill: 0 })),
    ...Array.from({ length: rest }, (_, i) => ({ late: true, until: Math.min((i + 1) * unit, over), fill: 0 })),
  ];
  for (const sheet of sheets) {
    // A sheet that spans two trays goes where most of its time falls.
    const slot = Math.floor((sheet.start + sheet.length / 2) / unit);
    sheet.tray = sheet.late ? team + Math.min(slot, rest - 1) : Math.min(slot, team - 1);
    const tray = trays[sheet.tray];
    sheet.height = sheet.length / unit; // 1 fills a tray.
    sheet.base = tray.fill;
    tray.fill += sheet.height;
  }
  return { sheets, trays, unit, share, used, over, needed: clock };
}
