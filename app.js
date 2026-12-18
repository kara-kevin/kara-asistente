'use strict';
const $ = (s) => document.querySelector(s);
const statusEl = $('#status'), transcriptEl = $('#transcript'), logEl = $('#log'), orb = $('#orb');
const OBD2_URL = 'https://kara-kevin.github.io/kara-obd2/';
let contacts = [];
try { contacts = JSON.parse(localStorage.getItem('karaContacts') || '[]'); } catch (e) { contacts = []; }
let recognition = null, wantListening = false, listening = false, speaking = false, awaitingCommand = false, installPrompt = null;

function normalize(text) {
  return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function setStatus(text) { statusEl.textContent = text; }
function log(title, detail, action) {
  const li = document.createElement('li');
  const time = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  li.innerHTML = '<b></b> <span></span>';
  li.querySelector('b').textContent = time + ' · ' + title;
  li.querySelector('span').textContent = detail || '';
  if (action) {
    li.appendChild(document.createTextNode(' '));
    const a = document.createElement('a');
    a.href = action.url; a.textContent = action.label; a.target = '_blank'; a.rel = 'noopener';
    a.style.color = '#ff6b64'; a.style.fontWeight = '800';
    li.appendChild(a);
  }
  logEl.prepend(li);
}
function speak(text) {
  setStatus(text);
  if (!('speechSynthesis' in window)) return;
  try {
    speaking = true;
    if (recognition && listening) recognition.stop();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-MX'; u.rate = 1;
    const voice = speechSynthesis.getVoices().find((v) => /^es[-_]MX/i.test(v.lang)) || speechSynthesis.getVoices().find((v) => /^es/i.test(v.lang));
    if (voice) u.voice = voice;
    u.onend = u.onerror = () => { speaking = false; restartRecognition(); };
    speechSynthesis.speak(u);
    setTimeout(() => { if (speaking && !speechSynthesis.speaking) { speaking = false; restartRecognition(); } }, 12000);
  } catch (e) { speaking = false; }
}
function digitsOnly(value) { return String(value || '').replace(/\D/g, ''); }
function findPhone(raw, normalized) {
  const match = String(raw || '').match(/\+?\d[\d\s-]{6,}\d/);
  if (match && digitsOnly(match[0]).length >= 7) return { phone: digitsOnly(match[0]), name: match[0].trim() };
  const sorted = [...contacts].sort((a, b) => b.name.length - a.name.length);
  for (const c of sorted) {
    if (normalized.includes(normalize(c.name))) return { phone: digitsOnly(c.phone), name: c.name };
  }
  return null;
}
function extractMessage(raw) {
  const lower = String(raw || '').toLowerCase();
  const markers = [' diciendole ', ' diciendo ', ' mensaje ', ' que '];
  for (const marker of markers) {
    const i = lower.indexOf(marker);
    if (i >= 0) return raw.slice(i + marker.length).trim().replace(/^["'“”]+|["'“”]+$/g, '');
  }
  return '';
}
function openAction(url, label, spoken) {
  log(label, 'Se abrió para que confirmes en la app correspondiente.', { label: 'Abrir de nuevo', url });
  const win = window.open(url, '_blank', 'noopener');
  if (!win) log('Ventana bloqueada', 'Toca «Abrir de nuevo» en este registro.');
  speak(spoken);
}
function wakeRemainder(normalized) {
  const m = normalized.match(/\b(?:kara|cara|carla)\b\s+(?:un\s+)?favor\b\s*(.*)$/);
  return m ? m[1].trim() : null;
}
function handleUtterance(raw, fromVoice) {
  const text = String(raw || '').trim();
  if (!text) return;
  transcriptEl.textContent = '“' + text + '”';
  const n = normalize(text);
  const rest = wakeRemainder(n);
  if (rest !== null) {
    orb.classList.add('awake');
    if (!rest) {
      awaitingCommand = true;
      log('Wake detectado', '«Kara, un favor». Esperando comando.');
      speak('Dime, te escucho. ¿WhatsApp, llamar u OBD2?');
      return;
    }
    awaitingCommand = false;
    executeCommand(rest, text);
    return;
  }
  if (fromVoice && wantListening && !awaitingCommand) {
    log('Escuchando wake', 'Di «Kara, un favor» para activar un comando.');
    setStatus('Escuchando… di «Kara, un favor».');
    return;
  }
  awaitingCommand = false;
  orb.classList.remove('awake');
  executeCommand(n, text);
}
function executeCommand(n, raw) {
  log('Comando', raw);
  if (/\b(detente|detener|para de escuchar|deja de escuchar)\b/.test(n)) { stopListening(); speak('Escucha detenida.'); return; }
  if (/\b(obd2|obd|diagnostico|escaner|codigos de falla|check engine)\b/.test(n)) {
    openAction(OBD2_URL, 'OBD2', 'Abriendo Kara OBD2.'); return;
  }
  if (/\b(whatsapp|whats|guasap)\b/.test(n)) {
    const target = findPhone(raw, n);
    const message = extractMessage(raw);
    if (target && target.phone) {
      const url = 'https://wa.me/' + target.phone + (message ? '?text=' + encodeURIComponent(message) : '');
      openAction(url, 'WhatsApp a ' + target.name, 'Abriendo WhatsApp para ' + target.name + '. Revisa y envía tú el mensaje.');
    } else if (/\babre\b|\babrir\b/.test(n) && !message) {
      openAction('https://wa.me/', 'WhatsApp', 'Abriendo WhatsApp.');
    } else {
      speak('No encontré ese contacto. Guarda su nombre y teléfono abajo, o di el número completo con lada de país.');
      log('WhatsApp', 'Falta contacto o número. Ejemplo: WhatsApp al 5215512345678 que ya voy.');
    }
    return;
  }
  if (/\b(llama|llamar|marca|telefonea)\b/.test(n)) {
    if (n.includes('ayuda')) { speak('Di: Kara, un favor, llama a un contacto guardado, o di el número completo.'); return; }
    const target = findPhone(raw, n);
    if (target && target.phone) {
      const url = 'tel:+' + target.phone;
      log('Llamar a ' + target.name, 'Se abrió el marcador para que confirmes.', { label: 'Llamar de nuevo', url });
      speak('Abriendo el marcador para llamar a ' + target.name + '.');
      setTimeout(() => { window.location.href = url; }, 350);
    } else {
      speak('No encontré ese contacto. Guarda su nombre y teléfono abajo, o di el número completo.');
    }
    return;
  }
  if (n.includes('hora')) { speak('Son las ' + new Date().toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) + '.'); return; }
  if (n.includes('fecha') || n.includes('que dia')) { speak('Hoy es ' + new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.'); return; }
  if (/\b(ayuda|que puedes hacer|comandos)\b/.test(n)) {
    speak('Puedes decir: Kara, un favor, manda WhatsApp a un contacto que ya voy; llama a un contacto; o abre OBD2.'); return;
  }
  if (/\b(hola|gracias)\b/.test(n)) { speak('Hola, soy Kara. Di: Kara, un favor, y luego tu comando.'); return; }
  speak('No entendí ese comando todavía. Prueba con WhatsApp, llamar u OBD2.');
}
function setupRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { setStatus('Este navegador no soporta reconocimiento de voz. Usa Chrome o Edge, o escribe el comando.'); log('Voz no disponible', 'SpeechRecognition no está disponible en este navegador.'); return false; }
  if (recognition) return true;
  recognition = new SR();
  recognition.lang = 'es-MX'; recognition.continuous = true; recognition.interimResults = true; recognition.maxAlternatives = 1;
  recognition.onstart = () => { listening = true; orb.classList.add('listening'); setStatus(awaitingCommand ? 'Te escucho…' : 'Escuchando… di «Kara, un favor».'); };
  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) handleUtterance(result[0].transcript, true);
      else interim += result[0].transcript;
    }
    if (interim) transcriptEl.textContent = '“' + interim.trim() + '…”';
  };
  recognition.onerror = (event) => {
    listening = false; orb.classList.remove('listening');
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') { wantListening = false; setStatus('Permiso de micrófono denegado. Actívalo en el navegador e inténtalo otra vez.'); }
    else if (event.error !== 'no-speech' && event.error !== 'aborted') log('Error de voz', event.error);
  };
  recognition.onend = () => { listening = false; orb.classList.remove('listening'); restartRecognition(); };
  return true;
}
function restartRecognition() {
  if (!wantListening || speaking || listening || !recognition) return;
  setTimeout(() => { if (wantListening && !speaking && !listening) { try { recognition.start(); } catch (e) {} } }, 450);
}
function startListening() {
  if (!setupRecognition()) return;
  wantListening = true;
  try { recognition.start(); } catch (e) { restartRecognition(); }
  log('Escucha activada', 'Wake: «Kara, un favor».');
}
function stopListening() {
  wantListening = false; awaitingCommand = false; orb.classList.remove('listening', 'awake');
  if (recognition && listening) { try { recognition.stop(); } catch (e) {} }
  setStatus('Escucha detenida. Toca el orbe para reactivarla.');
}
function renderContacts() {
  const list = $('#contactList'); list.innerHTML = '';
  if (!contacts.length) { list.innerHTML = '<li><span>Sin contactos guardados todavía.<small>Agrega uno para decir «llama a…» o «WhatsApp a…».</small></span></li>'; return; }
  contacts.forEach((c, index) => {
    const li = document.createElement('li');
    const span = document.createElement('span'); span.textContent = c.name;
    const small = document.createElement('small'); small.textContent = c.phone; span.appendChild(small);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn small'; btn.textContent = 'Borrar';
    btn.addEventListener('click', () => { contacts.splice(index, 1); localStorage.setItem('karaContacts', JSON.stringify(contacts)); renderContacts(); });
    li.append(span, btn); list.appendChild(li);
  });
}
$('#listenBtn').addEventListener('click', startListening);
$('#stopBtn').addEventListener('click', stopListening);
orb.addEventListener('click', () => wantListening ? stopListening() : startListening());
$('#commandForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#commandInput').value; $('#commandInput').value = ''; handleUtterance(v, false); });
document.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => handleUtterance(b.dataset.cmd, false)));
$('#contactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#contactName').value.trim(), phone = digitsOnly($('#contactPhone').value);
  if (!name || phone.length < 7) { speak('Revisa el nombre y el teléfono del contacto.'); return; }
  contacts = contacts.filter((c) => normalize(c.name) !== normalize(name));
  contacts.push({ name, phone });
  localStorage.setItem('karaContacts', JSON.stringify(contacts));
  e.target.reset(); renderContacts(); log('Contacto guardado', name + ' · ' + phone); speak('Contacto ' + name + ' guardado en este dispositivo.');
});
$('#clearLog').addEventListener('click', () => { logEl.innerHTML = ''; });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; $('#installBtn').hidden = false; });
$('#installBtn').addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('#installBtn').hidden = true; });
function updateNet() { $('#netStatus').textContent = navigator.onLine ? 'En línea' : 'Sin conexión'; }
window.addEventListener('online', updateNet); window.addEventListener('offline', updateNet); updateNet();
renderContacts();
log('Kara lista', 'Toca Escuchar y di «Kara, un favor».');
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
