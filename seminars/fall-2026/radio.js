const get = id => document.getElementById(id);
const songs = [...document.querySelectorAll('.queue button')];
let popup, timer, current = 0;
for (let i = 0; i < 16; i++) {
  const bar = document.createElement('i');
  bar.style.animationDelay = -(i * 0.37) + 's';
  bar.style.animationDuration = (0.25 + i % 5 * 0.09) + 's';
  get('bars').append(bar);
}

function selectSong(index) {
  songs[current].removeAttribute('aria-current');
  current = (index + songs.length) % songs.length;
  const row = songs[current];
  row.setAttribute('aria-current', 'true');
  get('track').textContent = row.firstChild.textContent;
  const list = row.parentElement;
  if (row.offsetTop < list.offsetTop + list.scrollTop ||
      row.offsetTop + row.offsetHeight > list.offsetTop + list.scrollTop + list.clientHeight)
    list.scrollTop = row.offsetTop - list.offsetTop - 50;
}

function send(action, value) {
  if (popup && !popup.closed) popup.postMessage({action, value}, location.origin);
}
function settings() {
  return {videos:songs.map(row => row.dataset.video), index:current, volume:Number(get('volume').value), repeat:get('repeat').ariaPressed === 'true'};
}
function start(index) {
  if (index !== undefined) selectSong(index);
  if (popup && !popup.closed) {
    send(index === undefined ? 'play' : 'select', settings());
    return;
  }
  clearInterval(timer);
  popup = window.open('player.html', 'math490Radio', 'popup,width=540,height=360');
  get('state').textContent = popup ? 'LOADING' : 'ALLOW POP-UPS';
  if (popup) timer = setInterval(() => { if (popup.closed) stopRadio(); }, 500);
}
function stopRadio() {
  clearInterval(timer);
  if (popup) popup.close();
  popup = null;
  get('state').textContent = 'READY';
  get('clock').textContent = '00:00';
  get('seek').value = 0;
  get('seek').disabled = true;
  get('bars').classList.remove('running');
}
songs.forEach((row,i) => row.onclick = () => start(i));
selectSong(0);
get('play').onclick = () => start();
get('prev').onclick = () => start(current - 1);
get('next').onclick = () => start(current + 1);
get('hold').onclick = () => send('pause');
get('stop').onclick = stopRadio;
get('volume').oninput = e => send('volume', Number(e.target.value));
get('seek').oninput = e => send('seek', Number(e.target.value));
get('repeat').onclick = e => {
  e.currentTarget.ariaPressed = String(!settings().repeat);
  send('repeat', settings().repeat);
};
get('pl').onclick = e => {
  get('songs').hidden = !get('songs').hidden;
  e.target.ariaExpanded = String(!get('songs').hidden);
};
window.addEventListener('message', event => {
  if (!popup || event.source !== popup || event.origin !== location.origin) return;
  if (event.data === 'ready') return send('select', settings());
  const {index, seconds, duration, status} = event.data;
  if (songs[index] && current !== index) selectSong(index);
  get('clock').textContent = [Math.floor(seconds / 60),seconds % 60].map(n => String(n).padStart(2,'0')).join(':');
  get('state').textContent = status;
  get('bars').classList.toggle('running', status === 'PLAYING');
  get('seek').disabled = !duration;
  get('seek').max = duration;
  if (!get('seek').matches(':active')) get('seek').value = seconds;
});
const transitionOverlay = document.querySelector('.screen-glitch');
transitionOverlay.addEventListener('animationend', event => {
  if (event.target === transitionOverlay)
    document.documentElement.classList.remove('mode-glitch');
});
get('retro').addEventListener('change', () => {
  stopRadio();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.remove('mode-glitch');
  void transitionOverlay.offsetWidth;
  document.documentElement.classList.add('mode-glitch');
});
window.addEventListener('pagehide', stopRadio);

const radio = document.querySelector('.radio');
const grip = get('grip');
const bands = ['PRE','60','170','310','600','1K','3K','6K','12K','14K','16K'];
radio.querySelectorAll('.levels i').forEach((bar,i) => bar.dataset.label = bands[i]);
get('vis').onclick = () => {
  get('visual').hidden = !get('visual').hidden;
  get('vis').ariaExpanded = String(!get('visual').hidden);
};
get('skin').onclick = () => {
  const skins = ['classic','ice','berry'];
  radio.dataset.skin = skins[(skins.indexOf(radio.dataset.skin || 'classic') + 1) % skins.length];
};
get('shade').onclick = () => {
  const compact = radio.classList.toggle('compact');
  get('shade').ariaExpanded = String(!compact);
  get('shade').textContent = compact ? '+' : '−';
};
grip.ondblclick = e => { if (!e.target.closest('button, a')) get('shade').click(); };

let drag;
function dock() {
  radio.classList.remove('moved');
  radio.style.removeProperty('top');
  radio.style.removeProperty('left');
}
function move(x,y) {
  radio.style.left = Math.max(0,Math.min(x,innerWidth - radio.offsetWidth)) + 'px';
  radio.style.top = Math.max(0,Math.min(y,innerHeight - radio.offsetHeight)) + 'px';
}
grip.onpointerdown = e => {
  if (e.button || e.target.closest('button, a') || innerHeight < 520) return;
  const rect = radio.getBoundingClientRect();
  drag = [e.clientX - rect.left,e.clientY - rect.top];
  grip.setPointerCapture(e.pointerId);
};
grip.onpointermove = e => {
  if (!drag) return;
  radio.classList.add('moved');
  move(e.clientX - drag[0], e.clientY - drag[1]);
};
grip.onlostpointercapture = () => { drag = null; };
get('dock').onclick = dock;
window.addEventListener('resize', dock);
new ResizeObserver(() => {
  if (radio.classList.contains('moved')) move(radio.offsetLeft, radio.offsetTop);
}).observe(radio);
