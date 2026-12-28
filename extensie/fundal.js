// Urmărește arhiva publică și anunță partidele noi. Nu atinge paginile chess.com și nu vede partidele în curs.
const pagina = (hash = '') => chrome.runtime.getURL('index.html') + hash;
const idPartida = u => u?.match(/^https:\/\/www\.chess\.com\/(?:[a-z]{2}\/)?game\/(?:live\/|daily\/)?([\w-]+)/)?.[1];

// Click pe iconiță: pe pagina unei partide o deschide pe ea, altfel lista.
chrome.action.onClicked.addListener(tab => {
  const id = idPartida(tab.url);
  chrome.tabs.create({ url: pagina(id ? `#/joc/${id}` : ''), index: tab.index + 1 });
});
chrome.notifications.onClicked.addListener(id => { chrome.tabs.create({ url: pagina(`#/joc/${id}`) }); chrome.notifications.clear(id); });

chrome.runtime.onInstalled.addListener(({ reason }) => {
  chrome.alarms.create('partide', { periodInMinutes: 2 });
  if (reason === 'install') chrome.tabs.create({ url: pagina() });
});
chrome.runtime.onStartup.addListener(() => chrome.alarms.create('partide', { periodInMinutes: 2 }));
chrome.alarms.onAlarm.addListener(verifica);

async function verifica() {
  const { utilizator: u, vazut, anuntat = 0 } = await chrome.storage.local.get(['utilizator', 'vazut', 'anuntat']);
  if (!u) return;
  try {
    const l = await (await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(u.toLowerCase())}/games/archives`)).json();
    if (!l.archives?.length) return;
    const { games } = await (await fetch(l.archives.at(-1))).json();
    const g = games.filter(x => x.rules === 'chess').at(-1);
    if (!g) return;
    if (!vazut) { await chrome.storage.local.set({ vazut: g.end_time, anuntat: g.end_time }); return; }
    const noi = games.filter(x => x.rules === 'chess' && x.end_time > vazut).length;
    await chrome.action.setBadgeBackgroundColor({ color: '#5d8f2f' });
    await chrome.action.setBadgeText({ text: noi ? String(noi) : '' });
    if (g.end_time > Math.max(vazut, anuntat)) {
      await chrome.storage.local.set({ anuntat: g.end_time });
      const el = g.white.username.toLowerCase() === u.toLowerCase() ? g.black : g.white;
      chrome.notifications.create(g.url.split('/').pop(), { type: 'basic', iconUrl: chrome.runtime.getURL('128.png'), title: `Partida cu ${el.username} s-a terminat`, message: 'Apasă ca să vezi ce ai jucat bine și unde ai greșit.' });
    }
  } catch { /* fără net: se încearcă la următoarea alarmă */ }
}
