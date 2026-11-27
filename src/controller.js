"use strict";
const controller=document.querySelector('.controller');
const overlay=document.body.classList.contains('overlay');
// OBS reloads the configured source URL when it restarts. Keep its edits scoped to that URL.
const obsSettingsKey = overlay && window.obsstudio ? 'overlay-settings:' + location.href : null;
let query = location.search;
if (obsSettingsKey) {
  try { query = localStorage.getItem(obsSettingsKey) ?? query; } catch {}
}
const params = new URLSearchParams(query);
let manual=false,manualButtons={},manualAxes=[0,0,0,0],modeButton=document.querySelector('#mode');
const buttonNames=['button-1','button-2','button-3','button-4','button-left-shoulder-top','button-right-shoulder-top','button-left-shoulder-bottom','button-right-shoulder-bottom','button-select','button-start','stick-1','stick-2','button-dpad-top','button-dpad-bottom','button-dpad-left','button-dpad-right','button-meta','touch-pad'];
const el=name=>controller.querySelector('[data-name="'+name+'"]');
const clamp=n=>Math.min(1,Math.max(0,Number(n)||0));

// Move the opaque cap and its indicator together; the indicator also shows tilt within the cap.
const svgNS='http://www.w3.org/2000/svg';
function svgNode(tag,attributes,parent){
 const node=document.createElementNS(svgNS,tag);
 for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));
 parent.appendChild(node);return node;
}
const analogSticks=['left','right'].map((side,index)=>{
 const stick=el('stick-'+(index+1));
 const svg=svgNode('svg',{viewBox:'0 0 526 308','aria-hidden':'true'},stick);
 const defs=svgNode('defs',{},svg),gradientId=side+'-analog-highlight';
 const gradient=svgNode('linearGradient',{id:gradientId,x1:'0%',y1:'0%',x2:'100%',y2:'100%'},defs);
 const start=svgNode('stop',{offset:'0%','stop-color':'#202020'},gradient);
 const end=svgNode('stop',{offset:'100%','stop-color':'#202020'},gradient);
 const baseX=index===0?146.886:318.285,baseY=index===0?207.851:206.95;
 const group=svgNode('g',{transform:'translate('+baseX+' '+baseY+')'},svg);
 svgNode('ellipse',{cx:29.376,cy:27.65,rx:29.376,ry:27.65,fill:'url(#'+gradientId+')',stroke:'#AAA','stroke-width':2},group);
 svgNode('ellipse',{cx:29.376,cy:32.258,rx:21.779,ry:18.433,fill:'none',stroke:'#AAA'},group);
 const point=svgNode('ellipse',{cx:29.376,cy:36.355,rx:8.104,ry:7.681,fill:'#FFFFFF'},group);
 return {point,start,end,group,baseX,baseY};
});
controller.classList.add('analog-feedback');
function mixStickColor(target,amount){
 return '#'+target.map(channel=>Math.round(32+(channel-32)*amount).toString(16).padStart(2,'0')).join('');
}
function renderStick(index,x,y){
 x=Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;
 y=Number.isFinite(y)?Math.max(-1,Math.min(1,y)):0;
 const distance=Math.hypot(x,y),amount=Math.max(0,(Math.min(1,distance)-.09)/.91);
 const directionX=distance?x/distance:0,directionY=distance?y/distance:0;
 // At full tilt, place the indicator center on the cap outline.
 // The original indicator rests below the cap center. Find the edge from that origin.
 const originY=(36.355-27.65)/27.65,projection=originY*directionY;
 const travel=-projection+Math.sqrt(projection*projection+1-originY*originY);
 const {point,start,end,group,baseX,baseY}=analogSticks[index];
 group.setAttribute('transform','translate('+(baseX+directionX*amount*12)+' '+(baseY+directionY*amount*12)+')');
 point.setAttribute('cx',String(29.376+directionX*amount*29.376*travel));
 point.setAttribute('cy',String(36.355+directionY*amount*27.65*travel));
 start.setAttribute('stop-color',mixStickColor([195,195,0],amount));
 end.setAttribute('stop-color',mixStickColor([89,27,19],amount));
}
function renderPad(pad){
 renderTouches(pad?.touches || []);
 controller.classList.toggle('disconnected',!pad);
 for(let i=0;i<buttonNames.length;i++){
  const target=el(buttonNames[i]);if(!target)continue;
  const value=pad?clamp(typeof pad.buttons[i]==='number'?pad.buttons[i]:pad.buttons[i]?.value):0;
  target.classList.toggle('pressed',value>.25);
  if(i===6||i===7){target.style.opacity='1';target.style.clipPath='inset('+((1-value)*100)+'% 0 0 0)';}
 }
 for(let i=0;i<2;i++){
  let x=Number(pad?.axes[i*2])||0,y=Number(pad?.axes[i*2+1])||0;
  renderStick(i,x,y);
 }
}

// WebHID report data excludes the report ID. The full Bluetooth reports
// prefix the USB layout with one byte (DualSense) or two bytes (DualShock 4).
const sony = 0x054c;
const sonyModels = new Map([
  [0x0ce6, 'DualSense'], [0x0df2, 'DualSense Edge'],
  [0x05c4, 'DualShock 4'], [0x09cc, 'DualShock 4']
]);
const filters = [{usagePage: 1, usage: 5}];

function readInput(productId, reportId, data, previousTouches = []) {
  const ds4 = sonyModels.get(productId) === 'DualShock 4';
  const simple = reportId === 1 && data.byteLength === 9;
  const usb = reportId === 1 && data.byteLength === 63;
  const bluetooth = reportId === (ds4 ? 0x11 : 0x31) && data.byteLength === 77;
  if (!simple && !usb && !bluetooth) return null;

  const offset = bluetooth ? (ds4 ? 2 : 1) : 0;
  const byte = index => data.getUint8(offset + index);
  const legacy = ds4 || simple;
  const faceIndex = legacy ? 4 : 7;
  const face = byte(faceIndex);
  const shoulders = byte(faceIndex + 1);
  const system = byte(faceIndex + 2);
  const hat = face & 15;
  const bit = (flags, index) => (flags >> index) & 1;
  const buttons = [
    bit(face, 5), bit(face, 6), bit(face, 4), bit(face, 7),
    bit(shoulders, 0), bit(shoulders, 1), byte(legacy ? 7 : 4) / 255, byte(legacy ? 8 : 5) / 255,
    bit(shoulders, 4), bit(shoulders, 5), bit(shoulders, 6), bit(shoulders, 7),
    Number([7, 0, 1].includes(hat)), Number([3, 4, 5].includes(hat)),
    Number([5, 6, 7].includes(hat)), Number([1, 2, 3].includes(hat)),
    bit(system, 0), bit(system, 1)
  ];
  const axes = [0, 1, 2, 3].map(i => byte(i) * 2 / 255 - 1);
  const touches = [];
  if (!simple) {
    const count = ds4 ? Math.min(byte(32), bluetooth ? 4 : 3) : 1;
    // A DS4 frame with zero touch samples carries no update for the surface.
    if (ds4 && !count) touches.push(...previousTouches);
    const first = ds4 ? 34 + (count - 1) * 9 : 32;
    for (let slot = 0; count && slot < 2; slot++) {
      const i = first + 4 * slot;
      if (byte(i) & 0x80) continue;
      const x = byte(i + 1) | ((byte(i + 2) & 15) << 8);
      const y = (byte(i + 2) >> 4) | (byte(i + 3) << 4);
      touches.push({id: byte(i) & 127, x: clamp(x / 1919), y: clamp(y / (ds4 ? 941 : 1079))});
    }
  }
  return {buttons, axes, touches};
}

// Project the sensor rectangle into the tapered touch surface of the artwork.
const surface = svgNode('svg', {viewBox:'0 0 526 308', 'aria-hidden':'true'}, el('touch-pad'));
surface.classList.add('touch-surface');
const trails = svgNode('g', {}, surface);
const dots = svgNode('g', {}, surface);
const contacts = new Map();
const colors = ['#faf8dd', '#e8ca50'];
function renderTouches(touches) {
  for (const [id, contact] of contacts) {
    if (touches.some(t => t.id === id)) continue;
    contact.dot.remove();
    contact.line.classList.add('lifted');
    contacts.delete(id);
  }
  for (const {id, x, y} of touches) {
    let contact = contacts.get(id);
    if (!contact) {
      const color = colors.find(c => ![...contacts.values()].some(t => t.color === c)) || colors[0];
      const line = svgNode('polyline', {stroke:color, fill:'none','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round'}, trails);
      const dot = svgNode('circle', {r:4.5, fill:color, stroke:'#29281f','stroke-width':1.5}, dots);
      contact = {color, line, dot, points:[]};
      contacts.set(id, contact);
    }
    const halfWidth = 96 - 29 * y;
    const px = (263 + (2 * x - 1) * halfWidth).toFixed(2);
    const py = (73 + 93 * y).toFixed(2);
    const point = px + ',' + py;
    if (contact.points.at(-1) === point) continue;
    contact.points.push(point);
    if (contact.points.length > 96) contact.points.shift();
    contact.line.setAttribute('points', contact.points.join(' '));
    contact.dot.setAttribute('cx', px);
    contact.dot.setAttribute('cy', py);
  }
}
trails.addEventListener('animationend', event => event.target.remove());
function clearTracks() {
  for (const el of trails.querySelectorAll('.lifted')) el.remove();
  for (const {line, points} of contacts.values()) {
    points.splice(0, Math.max(0, points.length - 1));
    line.setAttribute('points', points.join(' '));
  }
}
document.querySelector('#clear-tracks')?.addEventListener('click', clearTracks);

const deviceIndex = Math.max(0, (parseInt(params.get('p'), 10) || 1) - 1);
const useHid = params.get('input') === 'hid';
const chroma = overlay && params.get('chroma') === '1';
const canChooseDevice = useHid && !window.obsstudio;
const connectButton = document.querySelector('#connect');
const statusLabel = document.querySelector('#status');
const manualTouches = new Map();
let activeDevice = null;
let activeProfile = null;
let openingDevice = null;
let latest = null;
let gamepad = null;
let gamepadBlocked = false;
let message = useHid ? 'Waiting for an authorized WebHID controller' : 'Waiting for a controller. Press a controller button.';
let selecting = false;
let rescanPending = false;
let requestedFull = false;
let dirty = true;
const logoOption = document.querySelector('#show-ps-logo');
const overlayLink = document.querySelector('#open-overlay');
const inputOption = document.querySelector('#input-api');
if (inputOption) {
  inputOption.value = useHid ? 'hid' : 'gamepad';
  inputOption.addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('input', inputOption.value);
    url.searchParams.set('logo', logoOption.checked ? '1' : '0');
    location.assign(url);
  });
  if (useHid) {
    document.querySelector('#input-help').textContent = 'Open the overlay in Chrome or Edge and select Connect WebHID controller. Xbox-compatible HID gamepads show buttons, triggers and sticks. Supported PlayStation controllers also show touch trails. For OBS window capture, add &chroma=1 and apply a green Chroma Key filter.';
  }
}

function applyLogo(enabled) {
  controller.classList.toggle('show-ps-logo', enabled);
  if (logoOption) logoOption.checked = enabled;
  if (overlayLink) {
    const url = new URL('overlay.html', location.href);
    url.searchParams.set('logo', enabled ? '1' : '0');
    if (params.has('p')) url.searchParams.set('p', String(deviceIndex + 1));
    if (useHid) url.searchParams.set('input', 'hid');
    overlayLink.href = url.href;
  }
}

// The overlay's appearance depends only on its own URL.
let showLogo = params.get('logo') === '1';
if (!overlay && !params.has('logo')) {
  try { showLogo = localStorage.getItem('show-ps-logo:' + (deviceIndex + 1)) === 'on'; } catch {}
}
applyLogo(showLogo);
logoOption?.addEventListener('change', () => {
  applyLogo(logoOption.checked);
  try { localStorage.setItem('show-ps-logo:' + (deviceIndex + 1), logoOption.checked ? 'on' : 'off'); } catch {}
});
if (chroma) document.body.classList.add('chroma');
connectButton.hidden = !canChooseDevice;

if (overlay) {
  const dialog = document.querySelector('#overlay-settings');
  const form = document.querySelector('#settings-form');
  const {input, p, logo, chroma: green} = form.elements;
  const urlField = document.querySelector('#settings-url');

  function settingsUrl() {
    const url = new URL(location.href);
    for (const [name, value] of [
      ['input', input.value === 'hid' ? 'hid' : ''], ['p', p.value],
      ['logo', logo.checked ? '1' : ''], ['chroma', green.checked ? '1' : '']
    ]) {
      if (!value) url.searchParams.delete(name);
      else url.searchParams.set(name, value);
    }
    return url;
  }
  function syncSettings() {
    urlField.value = settingsUrl().href;
    connectButton.hidden = !canChooseDevice || input.value !== 'hid';
  }
  document.querySelector('#settings-trigger').addEventListener('click', () => {
    input.value = useHid ? 'hid' : 'gamepad';
    p.value = params.has('p') ? String(deviceIndex + 1) : '';
    logo.checked = controller.classList.contains('show-ps-logo');
    green.checked = document.body.classList.contains('chroma');
    syncSettings();
    dialog.showModal();
  });
  form.addEventListener('input', syncSettings);
  urlField.addEventListener('click', () => urlField.select());
  document.querySelector('#settings-cancel').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const url = settingsUrl();
    dialog.close();
    if (obsSettingsKey) {
      try {
        localStorage.setItem(obsSettingsKey, url.search);
        if (url.search !== query) location.reload();
        return;
      } catch {}
    }
    if (url.href !== location.href) location.replace(url.href);
  });
}

function updateStatus() {
  let status = message;
  if (!latest && gamepad) status = 'Gamepad API · ' + gamepad.id;
  else if (!latest && gamepadBlocked) status = 'Gamepad API access is restricted. Open an HTTPS or file:/// URL.';
  statusLabel.textContent = manual ? 'Manual test (preview only)' : status;
  connectButton.disabled = !canChooseDevice || selecting || !navigator.hid;
  connectButton.textContent = activeDevice ? 'Change WebHID controller' : 'Connect WebHID controller';
}
function setPad(pad) {
  if (!pad) {
    renderTouches([]);
    clearTracks();
  }
  latest = pad;
  dirty = true;
}
function onReport(event) {
  if (event.device !== activeDevice) return;
  const pad = activeProfile.read(event.reportId, event.data, latest?.touches);
  if (!pad) return;
  const first = !latest;
  setPad(pad);
  const simple = activeProfile.sony && event.data.byteLength === 9;
  const next = 'WebHID · ' + activeProfile.name + (simple ? ' · Basic Bluetooth report, waiting for touch coordinates' : ' · Connected');
  if (first || message !== next) { message = next; updateStatus(); }
  // HID events can still arrive between throttled timer ticks in the background.
  if (!manual && performance.now() - lastPaint >= tickMs) paint();
  if (simple && !requestedFull) {
    requestedFull = true;
    // Reading calibration requests full Bluetooth input, including both contacts.
    activeDevice.receiveFeatureReport(0x05).catch(() => {});
  }
}
async function releaseDevice() {
  const previous = activeDevice;
  activeDevice = null;
  activeProfile = null;
  previous?.removeEventListener('inputreport', onReport);
  setPad(null);
  if (previous?.opened) await previous.close().catch(() => {});
}
function hidProfile(device) {
  for (const collection of device.collections) {
    if (collection.usagePage !== 1 || collection.usage !== 5) continue;
    if (device.vendorId === sony && sonyModels.has(device.productId)) {
      return {device, name: sonyModels.get(device.productId), sony: true,
        read: (id, data, touches) => readInput(device.productId, id, data, touches)};
    }
    const read = xboxReportReader(collection);
    if (read) return {device, name: device.productName || 'Xbox-compatible gamepad', read};
  }
  return null;
}
async function selectDevice(prompt) {
  if (!useHid || !navigator.hid || (prompt && !canChooseDevice)) return;
  if (selecting) {
    if (!prompt) rescanPending = true;
    return;
  }
  selecting = true;
  updateStatus();
  try {
    const devices = prompt ? await navigator.hid.requestDevice({filters}) : await navigator.hid.getDevices();
    const candidates = devices.map(hidProfile).filter(Boolean);
    const profile = candidates[prompt ? 0 : deviceIndex];
    if (!profile) {
      if (prompt) message = devices.length ? 'Unsupported HID layout. Choose Gamepad API.' : 'No device selected.';
      return;
    }
    const {device} = profile;
    if (device === activeDevice && device.opened) return;
    openingDevice = device;
    if (!device.opened) await device.open();
    if (openingDevice !== device) return;
    await releaseDevice();
    if (openingDevice !== device || !device.opened) return;
    activeDevice = device;
    activeProfile = profile;
    requestedFull = false;
    device.addEventListener('inputreport', onReport);
    message = profile.name + ' · Waiting for input';
  } catch (error) {
    message = 'Could not connect to the controller · ' + error.message;
  } finally {
    openingDevice = null;
    selecting = false;
    updateStatus();
    if (rescanPending) {
      rescanPending = false;
      if (!activeDevice) selectDevice(false);
    }
  }
}
const tickMs = 1000 / 60;
let lastPaint = -Infinity;

function pollGamepad() {
  if (gamepadBlocked || !navigator.getGamepads) return;
  let pads;
  try {
    pads = navigator.getGamepads();
  } catch (error) {
    if (error.name !== 'SecurityError') throw error;
    gamepadBlocked = true;
    updateStatus();
    pads = [];
  }
  const raw = params.has('p') ? pads[deviceIndex] : Array.from(pads).find(pad => pad?.connected);
  const previous = gamepad;
  if (raw?.connected) {
    const buttons = Array.from(raw.buttons, b => typeof b === 'number' ? b : b.value);
    const axes = Array.from(raw.axes);
    if (previous && previous.id === raw.id && previous.index === raw.index &&
        buttons.length === previous.buttons.length && axes.length === previous.axes.length &&
        buttons.every((v, i) => v === previous.buttons[i]) && axes.every((v, i) => v === previous.axes[i])) return;
    gamepad = {id:raw.id, index:raw.index, buttons, axes};
  } else {
    gamepad = null;
  }
  if (gamepad !== previous) {
    dirty = true;
    if (previous?.id !== gamepad?.id) updateStatus();
  }
}

function paint() {
  if (manual) {
    renderPad({buttons:buttonNames.map(n => clamp(manualButtons[n])), axes:manualAxes, touches:[...manualTouches.values()]});
  } else if (dirty) {
    renderPad(latest || gamepad);
    dirty = false;
  }
  lastPaint = performance.now();
}
function tick() {
  if (!useHid) pollGamepad();
  paint();
}
function resumeInput() {
  gamepadBlocked = false;
  tick();
}
function fit(){
 const stage=document.querySelector('.stage'),scale=Math.min(stage.clientWidth/526,stage.clientHeight/308,overlay?Infinity:1);
 if(overlay)controller.style.setProperty('--fit',String(scale));
 else controller.style.transform='translate(-50%,-50%) scale('+scale+')';
}
window.addEventListener('resize',fit);fit();
function setManual(enabled) {
  if (manual === enabled) return;
  renderTouches([]);
  clearTracks();
  manualTouches.clear();
  manual = enabled;
  dirty = true;
  modeButton.textContent = enabled ? 'Use live controller' : 'Manual test';
  modeButton.setAttribute('aria-pressed', String(enabled));
  updateStatus();
}
modeButton?.addEventListener('click', () => setManual(!manual));
for(const button of document.querySelectorAll('[data-button]'))button.addEventListener('click',()=>{setManual(true);const key=button.dataset.button;manualButtons[key]=manualButtons[key]?0:1;button.setAttribute('aria-pressed',String(!!manualButtons[key]));});
for(const input of document.querySelectorAll('[data-trigger]'))input.addEventListener('input',()=>{setManual(true);manualButtons[input.dataset.trigger]=Number(input.value);input.nextElementSibling.textContent=Math.round(Number(input.value)*100)+'%';});
for(const input of document.querySelectorAll('[data-axis]'))input.addEventListener('input',()=>{setManual(true);manualAxes[Number(input.dataset.axis)]=Number(input.value);input.nextElementSibling.textContent=Number(input.value).toFixed(2);});
document.querySelector('#all')?.addEventListener('click',()=>{setManual(true);for(const n of buttonNames)manualButtons[n]=1;manualAxes=[.8,-.8,-.8,.8];syncControls();});
function syncControls(){for(const b of document.querySelectorAll('[data-button]'))b.setAttribute('aria-pressed',String(!!manualButtons[b.dataset.button]));for(const i of document.querySelectorAll('[data-trigger]')){i.value=manualButtons[i.dataset.trigger]||0;i.nextElementSibling.textContent=Math.round(Number(i.value)*100)+'%';}for(const i of document.querySelectorAll('[data-axis]')){i.value=manualAxes[Number(i.dataset.axis)];i.nextElementSibling.textContent=Number(i.value).toFixed(2);}}
document.querySelector('#reset')?.addEventListener('click',()=>{manualButtons={};manualAxes=[0,0,0,0];manualTouches.clear();renderTouches([]);clearTracks();syncControls();});
document.querySelector('#css-select')?.addEventListener('click',()=>{const text=document.querySelector('#css-text');text.hidden=false;text.value=document.querySelector('#skin-style').textContent;text.focus();text.select();});

if (!overlay) {
  for (const kind of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) {
    document.querySelector('.stage').addEventListener(kind, event => {
      const rect = controller.getBoundingClientRect();
      const y = ((event.clientY - rect.top) * 308 / rect.height - 73) / 93;
      const halfWidth = 96 - 29 * clamp(y);
      const x = (((event.clientX - rect.left) * 526 / rect.width - 263) / halfWidth + 1) / 2;
      if (kind === 'pointerdown') {
        if (x < 0 || x > 1 || y < 0 || y > 1 || manualTouches.size >= 2) return;
        setManual(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      } else if (!manualTouches.has(event.pointerId)) return;
      if (kind === 'pointerdown' || kind === 'pointermove') {
        manualTouches.set(event.pointerId, {id:event.pointerId, x:clamp(x), y:clamp(y)});
      } else manualTouches.delete(event.pointerId);
    });
  }
}
if (canChooseDevice) connectButton.addEventListener('click', () => {
  if (manual) setManual(false);
  selectDevice(true);
});
if (useHid && navigator.hid) {
  navigator.hid.addEventListener('disconnect', async ({device}) => {
    if (openingDevice === device) openingDevice = null;
    if (device !== activeDevice) return;
    const released = releaseDevice();
    message = 'Controller disconnected';
    updateStatus();
    await released;
    if (!activeDevice) selectDevice(false);
  });
  navigator.hid.addEventListener('connect', () => { if (!activeDevice) selectDevice(false); });
  selectDevice(false);
} else if (useHid || !navigator.getGamepads) {
  message = 'Input API unavailable. Open an HTTPS or file:/// URL.';
}
if (useHid && window.obsstudio) message = 'For WebHID pairing, open the overlay in Chrome or Edge. Use Gamepad API directly in OBS.';
window.addEventListener('gamepadconnected', resumeInput);
window.addEventListener('gamepaddisconnected', resumeInput);
window.addEventListener('pageshow', resumeInput);
window.addEventListener('focus', resumeInput);
document.addEventListener('visibilitychange', resumeInput);
// Sampling must continue when OBS stops delivering animation frames.
setInterval(tick, tickMs);
updateStatus();
tick();
