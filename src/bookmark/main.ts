/**
 * Bookmark install page for Bluewater: one button to drag onto the favourites bar.
 * The bookmark opens the hardware form on the Freshservice ticket you have open and reads the ticket.
 */
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import { buildBookmarklet } from '../shared/bookmarklet';
import { BRAND } from '../shared/brand';
import { BRAND_LOGO } from '../shared/brandLogo';

const base = location.href.replace(/[^/]*([?#].*)?$/, '');
const href = buildBookmarklet(base, BRAND.serviceNowHosts, { open: 'hardware' });
const nl = (navigator.language || '').toLowerCase().startsWith('nl');
const T = nl
  ? {
      title: 'Hardwareformulier in je favorietenbalk',
      intro: `Sleep de knop naar je favorietenbalk. Open daarna een ticket in ${BRAND.ticketSystem} en klik op de favoriet: het hardwareformulier opent op de pagina en leest het ticket in.`,
      btn: `${BRAND.name} Hardware Form`,
      steps: [
        'Geen favorietenbalk? Druk op Ctrl+Shift+B.',
        'Sleep de blauwe knop hierboven naar de favorietenbalk (niet klikken).',
        `Open een ticket in ${BRAND.ticketSystem} en klik op de favoriet.`,
      ],
      click: 'Niet klikken, maar slepen naar je favorietenbalk.',
      web: 'Werkt een favoriet niet op jouw computer? Gebruik dan de webversie',
      only: `De favoriet werkt alleen op ${BRAND.serviceNowHosts.join(', ')} en leest alleen het ticket dat je open hebt, met je eigen login.`,
    }
  : {
      title: 'Hardware form in your favourites bar',
      intro: `Drag the button to your favourites bar. Then open a ticket in ${BRAND.ticketSystem} and click the favourite: the hardware form opens on the page and reads the ticket.`,
      btn: `${BRAND.name} Hardware Form`,
      steps: [
        'No favourites bar? Press Ctrl+Shift+B.',
        'Drag the blue button above onto the favourites bar (do not click it).',
        `Open a ticket in ${BRAND.ticketSystem} and click the favourite.`,
      ],
      click: 'Do not click — drag it onto your favourites bar.',
      web: 'Favourite not working on your computer? Use the web version',
      only: `The favourite only works on ${BRAND.serviceNowHosts.join(', ')} and only reads the ticket you have open, with your own login.`,
    };

document.body.style.cssText = 'margin:0;background:#f6f6f5;color:#191919;font-family:Inter,ui-sans-serif,system-ui,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased';
const root = document.getElementById('root')!;
root.innerHTML = `
  <main style="max-width:640px;margin:0 auto;padding:40px 20px">
    <img src="${BRAND_LOGO.src}" alt="${BRAND.name}" style="height:28px;width:auto" />
    <h1 style="font-size:24px;font-weight:600;letter-spacing:-0.02em;margin:28px 0 8px">${T.title}</h1>
    <p style="font-size:15px;line-height:1.6;color:#555;margin:0 0 28px">${T.intro}</p>
    <div style="background:#fff;border:1px solid #e6e6e3;border-radius:16px;padding:28px;text-align:center">
      <a id="bm" href="#" style="display:inline-flex;align-items:center;gap:10px;background:#00329a;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 22px;border-radius:12px;cursor:grab">&#9776; ${T.btn}</a>
      <p id="hint" style="font-size:13px;color:#777;margin:14px 0 0">${T.click}</p>
    </div>
    <ol style="font-size:15px;line-height:1.7;color:#333;margin:24px 0;padding-left:22px">${T.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <p style="font-size:13px;line-height:1.6;color:#777">${T.only}</p>
    <p style="font-size:13px;line-height:1.6;color:#777">${T.web}: <a href="hardware.html" style="color:#00329a">hardware.html</a></p>
  </main>`;
const a = document.getElementById('bm') as HTMLAnchorElement;
a.href = href;
a.setAttribute('aria-label', T.btn);
a.addEventListener('click', (e) => {
  e.preventDefault();
  const h = document.getElementById('hint')!;
  h.style.color = '#b3332b';
});
