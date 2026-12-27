const button = document.createElement('button');
button.id = 'phone-play';
button.setAttribute('aria-haspopup', 'dialog');
const panel = document.createElement('dialog');
panel.id = 'phone-panel';
panel.setAttribute('aria-labelledby', 'phone-title');
panel.innerHTML = `
  <small>COURIER CITY &nbsp; / &nbsp; PLAYER 1</small>
  <h2 id="phone-title">Play by phone</h2>
  <p aria-live="polite"></p>
  <figure hidden>
    <img width="236" height="236" alt="Scan with your phone camera to join">
    <figcaption></figcaption>
  </figure>
  <footer><button id="phone-action"></button><button id="phone-close"></button></footer>`;
document.body.append(button, panel);
const find = selector => panel.querySelector(selector);
const action = find('#phone-action');
const back = find('#phone-close');
const qr = find('img');
let attempt, room, detach;

function show(status, title, message, primary, secondary = 'Cancel') {
  button.textContent = status;
  find('h2').textContent = title;
  find('p').textContent = message;
  find('figure').hidden = true;
  qr.removeAttribute('src');
  find('figcaption').textContent = '';
  action.textContent = primary || '';
  action.hidden = !primary;
  back.textContent = secondary;
}

function reset() {
  attempt?.abort();
  attempt = null;
  detach?.();
  detach = null;
  room?.close();
  room = null;
  show('Play by phone', 'Play by phone',
    'Connect to controller.plus to pair one phone. Its relay carries controls and button layouts over the internet. The phone site may count usage. No app or account needed.', 'Connect');
}

function failed() {
  reset();
  show('Phone · Retry', 'Could not connect',
    'The Controller+ room is unavailable or has expired. Local controls still work. Check your connection and retry controller.plus.', 'Retry');
}

function status(state) {
  if (state === 'paired') {
    show('P1 PHONE · Paired', 'Phone paired', 'Your phone controls Player 1. You can still use the computer.', 'Disconnect', 'Keep playing');
    panel.close();
  } else if (state === 'away') {
    show('P1 PHONE · Reconnecting', 'Reconnecting',
      'Return to the controller in the same phone tab. Local controls still work while you reconnect.', 'Disconnect', 'Keep playing');
  } else if (state === 'empty') {
    show('Phone · Scan to join', 'Scan to join',
      'Scan this code with your phone camera. Choose “Join in your browser”, then Play or Skip.', null);
    find('figure').hidden = false;
    qr.hidden = !room.qrSVG;
    if (room.qrSVG) qr.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(room.qrSVG);
    else if (room.joinCode) find('p').textContent = 'Open controller.plus on your phone and choose Enter Code.';
    else return failed();
    if (room.joinCode) find('figcaption').textContent = 'Enter code  ·  ' + room.joinCode;
  } else if (state === 'left') {
    reset();
    panel.close();
  } else failed();
}

async function connect() {
  const controller = attempt = new AbortController();
  const { signal } = controller;
  show('Phone · Connecting', 'Connecting…', 'Opening a room on controller.plus for one phone.', null);
  try {
    const { openRoom, attach } = await import('./controls.js');
    if (signal.aborted) return;
    const opened = await openRoom(signal);
    if (signal.aborted) return opened.close();
    room = opened;
    detach = attach(room, status);
  } catch {
    if (!signal.aborted) failed();
  }
}

qr.onerror = () => {
  if (find('figure').hidden) return;
  qr.hidden = true;
  if (!room.joinCode) failed();
  else find('p').textContent = 'Open controller.plus on your phone and choose Enter Code.';
};
button.onclick = () => panel.showModal();
action.onclick = () => {
  if (!room) return connect();
  reset();
  panel.close();
};
back.onclick = () => {
  if (!room || !find('figure').hidden) reset();
  panel.close();
};
panel.oncancel = () => back.click();
for (const element of [button, panel]) {
  element.onkeydown = event => {
    if (panel.open || ['Enter', 'Space'].includes(event.code)) event.stopPropagation();
  };
}
addEventListener('pagehide', () => {
  reset();
  panel.close();
});
reset();
