// Compile the gamepad's declared HID fields once per connection. WebHID gives
// the top-level collection's reports in wire order, including nested items.
function xboxReportFields(report) {
  const fields = new Map();
  let offset = 0;
  for (const item of report.items) {
    const {reportSize: size, reportCount: count, logicalMinimum: min, logicalMaximum: max} = item;
    if (!item.isConstant && !item.isArray && item.isAbsolute && size > 0 && size <= 32 && max > min) {
      for (let i = 0; i < count; i++) {
        const usage = item.isRange ? item.usageMinimum + i : item.usages[i];
        if (usage === undefined || (item.isRange && usage > item.usageMaximum)) continue;
        fields.set(usage, {offset: offset + i * size, size, min, max});
      }
    }
    offset += size * count; // Padding and unhandled usages still occupy bits.
  }
  return {id: report.reportId, bytes: Math.ceil(offset / 8), fields};
}

function hidFieldValue(data, field) {
  const shift = field.offset % 8;
  const start = Math.floor(field.offset / 8);
  const bytes = Math.ceil((shift + field.size) / 8);
  let raw = 0;
  for (let i = bytes - 1; i >= 0; i--) raw = raw * 256 + data.getUint8(start + i);
  const range = 2 ** field.size;
  raw = Math.floor(raw / 2 ** shift) % range;
  if (field.min < 0 && raw >= range / 2) raw -= range;
  return raw;
}

function xboxReportReader(collection) {
  const reports = collection.inputReports.map(xboxReportFields);
  const x = 0x10030, y = 0x10031, z = 0x10032, rx = 0x10033, ry = 0x10034, rz = 0x10035;
  const hat = 0x10039, brake = 0x200c5, accelerator = 0x200c4;
  const button = 0x90000, back = 0xc0224, home = 0xc0223, systemMenu = 0x10085;
  // The Xbox Wireless Bluetooth layouts and the XUSB gamepad layout put all
  // four stick axes, the hat and the face buttons in one input report.
  for (const main of reports) {
    const {fields} = main;
    if (![x, y, hat, button + 1, button + 2].every(u => fields.has(u))) continue;
    const simulationTriggers = fields.has(brake) && fields.has(accelerator);
    const sticks = simulationTriggers && fields.has(z) && fields.has(rz)
      ? [x, y, z, rz] : [x, y, rx, ry];
    if (!sticks.every(u => fields.has(u))) continue;
    if (!simulationTriggers && !fields.has(z)) continue;
    const triggers = simulationTriggers ? [brake, accelerator] : [z, rz];
    const combined = !fields.has(triggers[1]);

    // Button usages for A, B, X, Y, LB, RB, View, Menu, LS, RS and Guide.
    const extended = fields.has(button + 15);
    const usages = extended ? [1,2,4,5,7,8,11,12,14,15,13] : [1,2,3,4,5,6,7,8,9,10,11];
    if (!usages.slice(0, 6).every(u => fields.has(button + u))) continue;
    const controls = [0,1,2,3,4,5,8,9,10,11,16];
    const auxiliary = reports.filter(r => r.id !== main.id &&
      (r.fields.has(home) || r.fields.has(systemMenu) || r.fields.has(back)));
    const separateButtons = new Map();
    const pad = {buttons: Array(17).fill(0), axes: [0,0,0,0], touches: []};

    return (id, data) => {
      const report = id === main.id ? main : auxiliary.find(r => r.id === id);
      if (!report || data.byteLength < report.bytes) return null;
      function value(usage) {
        const field = report.fields.get(usage);
        return field ? hidFieldValue(data, field) : 0;
      }
      function normalized(usage) {
        const field = fields.get(usage);
        return clamp((value(usage) - field.min) / (field.max - field.min));
      }
      if (report === main) {
        pad.axes = sticks.map(u => normalized(u) * 2 - 1);
        for (let i = 0; i < usages.length; i++) pad.buttons[controls[i]] = value(button + usages[i]);
        if (combined) {
          const pressure = normalized(z) * 2 - 1;
          pad.buttons[6] = Math.max(0, pressure);
          pad.buttons[7] = Math.max(0, -pressure);
        } else {
          [pad.buttons[6], pad.buttons[7]] = triggers.map(normalized);
        }
        const direction = value(hat) - fields.get(hat).min;
        pad.buttons[12] = Number([7, 0, 1].includes(direction));
        pad.buttons[13] = Number([3, 4, 5].includes(direction));
        pad.buttons[14] = Number([5, 6, 7].includes(direction));
        pad.buttons[15] = Number([1, 2, 3].includes(direction));
      }
      for (const [usage, index] of [[back, 8], [home, 16], [systemMenu, 16]]) {
        if (!report.fields.has(usage)) continue;
        if (report === main) pad.buttons[index] ||= value(usage);
        else separateButtons.set(index, value(usage));
      }
      const buttons = pad.buttons.slice();
      for (const [index, pressed] of separateButtons) buttons[index] ||= pressed;
      return {buttons, axes: pad.axes, touches: pad.touches};
    };
  }
  return null;
}
