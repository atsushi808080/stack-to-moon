'use strict';
/* Extras for the copy on the open web: pass it on, keep the picture,
   add it to the home screen, and play without a network. */
(() => {
  const UA = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const app = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  /* LINE opens links in its own small browser, which forgets photos and has no full screen; this asks it for the phone's real one */
  if (/\bLine\//.test(UA) && !/openExternalBrowser/.test(location.search)) { location.replace(location.pathname + '?openExternalBrowser=1' + location.hash); return; }
  const open = location.origin + location.pathname + '?openExternalBrowser=1';

  booted.then(() => Sync.start());
  $('share').onclick = $('syncShare').onclick = async () => {
    const link = Sync.on ? Sync.link() : open, text = '跟' + babyName() + '一起疊到月亮上' + (Sync.on ? '（家人專用，請不要轉傳）' : '');
    try { if (navigator.share) return await navigator.share({ title: '疊到月亮上', text, url: link }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(link); fail('網址複製好了，貼給家人就可以玩'); } catch (e) { fail(link); }
  };

  /* on a phone the share sheet can put the family picture straight into the photo album */
  saver = { async save({ filename, data }) {
    const f = new File([data], filename, { type: data.type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') throw Object.assign(new Error('closed'), { code: 'declined' }); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; document.body.append(a); a.click(); a.remove();
  } };

  /* ---------- home screen ---------- */
  let offer = null; const show = on => { $('install').hidden = !on; $('first').hidden = !(on && ios); };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; show(true); });
  addEventListener('appinstalled', () => show(false));
  show(!app && matchMedia('(pointer: coarse)').matches);
  document.body.dataset.os = ios ? 'ios' : 'other';
  const how = async () => { if (offer) { const o = offer; offer = null; o.prompt(); return; } $('add').hidden = false; };
  $('install').onclick = $('firstHow').onclick = how; $('addOk').onclick = () => { $('add').hidden = true; };

  /* ask the browser to keep the family's photos when space runs low */
  $('famDone').addEventListener('click', () => { try { navigator.storage.persist().catch(() => { }); } catch (e) { /* not offered here */ } });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    /* a newer game has arrived on this phone: change over once the front page has been quiet for a moment, never in the middle of a game */
    let calm = 0; const swap = () => { calm = document.body.dataset.ui === 'home' && $('add').hidden && $('photo').hidden && !document.hidden ? calm + 1 : 0; if (calm > 2) location.reload(); else setTimeout(swap, 700); };
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', swap, { once: true });
    let reg = null, asked = 0; const ask = () => { if (reg && Date.now() - asked > 36e5) { asked = Date.now(); reg.update().catch(() => { }); } };   /* browsers do not always look for a newer one themselves */
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ask(); });
    setTimeout(() => navigator.serviceWorker.register('sw.js').then(r => { reg = r; ask(); }).catch(() => { }), 6000);
  }
})();
