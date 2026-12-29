const btn = document.getElementById('grantBtn');
const ring = document.getElementById('ring');
const title = document.getElementById('title');
const desc = document.getElementById('desc');

async function requestMic() {
  btn.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());

    ring.classList.add('ok');
    ring.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    title.textContent = 'Microphone ready';
    desc.textContent = 'Returning to Verba…';
    btn.style.display = 'none';

    try {
      chrome.runtime.sendMessage({ type: 'VERBA_MIC_PERMISSION_GRANTED' });
    } catch (_) {}

    setTimeout(() => window.close(), 700);
  } catch (err) {
    btn.disabled = false;
    ring.classList.add('err');
    title.textContent = 'Blocked by Chrome';
    desc.textContent = 'Allow microphone in the address bar lock icon, then retry.';
  }
}

btn.addEventListener('click', requestMic);
// Try immediately once in case Chrome allows direct prompt on tab load
setTimeout(() => {
  navigator.permissions?.query?.({ name: 'microphone' }).then((status) => {
    if (status.state === 'granted') {
      requestMic();
    }
  }).catch(() => {});
}, 100);
