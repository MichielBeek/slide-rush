// All player-facing text in two languages: Dutch (nl, the default) and English (en).
// Use t('key') for a piece of text; {name} placeholders are filled in from the second argument.
const LANG_KEY = 'slideRush.lang';
export let lang = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'nl';

const STR = {
  en: {
    single: 'Single', duo: 'Duo', together: 'Together',
    world: 'World', sled: 'Sled', gifts: 'gifts', gameMode: 'Game mode',
    sfxTitle: 'Sound effects on/off', musicTitle: 'Music on/off', langTitle: 'Taal: Nederlands', walletTitle: 'Gifts collected in all your rides',
    speed: 'Speed', steering: 'Steering', jump: 'Jump',
    player1: 'Player 1', player2: 'Player 2', riding: 'Riding', tapToRide: 'Tap to choose',
    letsRide: "Let's ride!", orPress: 'or press', menuHint: 'Click a name to rename · drag to look around',
    next: 'next', best: 'Best', shield: 'Shield', level: 'LVL',
    paused: 'Paused', breather: 'Take a breather!', pauseHelp: 'Press {p} to continue · {esc} for the menu',
    topSpeed: 'Top speed', levelWord: 'Level', jumps: 'Jumps', giftsWord: 'Gifts',
    rideAgain: 'Ride again', menu: 'Menu',
    noRecord: 'No record yet', newTag: 'New!', sledFor: 'Sled for',
    smooth: 'Smooth', soft: 'Soft', rough: 'Rough',
    great: 'Great on {g} ground', good: 'Good on {g} ground', slow: 'Slow on {g} ground',
    arrows: 'Arrows', steer: 'Steer', speedKey: 'Speed', jumpKey: 'Jump', pause: 'pause', menuKey: 'menu', steerW: 'steer', speedW: 'speed', lean: 'lean', jumpW: 'jump', or: 'or',
    skipIntro: 'Press any key to skip', go: 'GO!', extraLife: 'Extra life!',
    faster: 'Faster!', levelN: 'Level {n}', newRecord: 'New record!', beat: 'beat {n} m',
    giftRecord: 'Gift record!', moreThan: 'more than {n} gifts', shieldToast: 'Shield!', bathtubSaved: 'the bathtub saved you',
    newRecordGo: '🏆 New record!', bestGo: 'Best: {n} m', newGiftRecord: 'New gift record!', giftRecordGo: 'Gift record: {n}',
    wipeout: 'Wipeout!', oops: 'Oops!', crackTitle: 'Crack ahead!', crackSub: 'jump over it!',
    soloTitle: 'Single player', soloDesc: 'One rider, one sled. Pick who rides and dodge everything on the way down.',
    duoTitle: 'Duo', duoDesc: 'Two sleds side by side, never more than 8 m apart. You share 3 lives: grab hearts for more!',
    togetherTitle: 'Together', togetherDesc: 'One big sled for two. The one in front sets the speed and leans. The one in the back steers. You can both jump!', whoFront: 'In front:', inFront: 'In front', inBack: 'In the back',
    dadAria: "Dad's name", emmyAria: "Daughter's name",
  },
  nl: {
    single: 'Solo', duo: 'Duo', together: 'Samen',
    world: 'Wereld', sled: 'Slee', gifts: 'cadeaus', gameMode: 'Spelmodus',
    sfxTitle: 'Geluidseffecten aan/uit', musicTitle: 'Muziek aan/uit', langTitle: 'Language: English', walletTitle: 'Cadeaus verzameld in al je ritten',
    speed: 'Snelheid', steering: 'Sturen', jump: 'Springen',
    player1: 'Speler 1', player2: 'Speler 2', riding: 'Rijdt mee', tapToRide: 'Tik om te kiezen',
    letsRide: 'Glijden maar!', orPress: 'of druk op', menuHint: 'Klik op een naam om hem te veranderen · sleep om rond te kijken',
    next: 'nog', best: 'Record', shield: 'Schild', level: 'LVL',
    paused: 'Pauze', breather: 'Even op adem komen!', pauseHelp: 'Druk op {p} om verder te gaan · {esc} voor het menu',
    topSpeed: 'Topsnelheid', levelWord: 'Level', jumps: 'Sprongen', giftsWord: 'Cadeaus',
    rideAgain: 'Nog een keer', menu: 'Menu',
    noRecord: 'Nog geen record', newTag: 'Nieuw!', sledFor: 'Slee voor',
    smooth: 'Glad', soft: 'Zacht', rough: 'Ruw',
    great: 'Top op {g} ondergrond', good: 'Goed op {g} ondergrond', slow: 'Traag op {g} ondergrond',
    arrows: 'Pijltjes', steer: 'Sturen', speedKey: 'Snelheid', jumpKey: 'Springen', pause: 'pauze', menuKey: 'menu', steerW: 'sturen', speedW: 'snelheid', lean: 'leunen', jumpW: 'springen', or: 'of',
    skipIntro: 'Druk op een toets om over te slaan', go: 'HUP!', extraLife: 'Extra leven!',
    faster: 'Sneller!', levelN: 'Level {n}', newRecord: 'Nieuw record!', beat: 'verder dan {n} m',
    giftRecord: 'Cadeaurecord!', moreThan: 'meer dan {n} cadeaus', shieldToast: 'Schild!', bathtubSaved: 'het bad heeft je gered',
    newRecordGo: '🏆 Nieuw record!', bestGo: 'Record: {n} m', newGiftRecord: 'Nieuw cadeaurecord!', giftRecordGo: 'Cadeaurecord: {n}',
    wipeout: 'Onderuit!', oops: 'Oeps!', crackTitle: 'Kloof!', crackSub: 'spring eroverheen!',
    soloTitle: 'Eén speler', soloDesc: 'Eén rijder, één slee. Kies wie er rijdt en ontwijk alles op weg naar beneden.',
    duoTitle: 'Duo', duoDesc: 'Twee sleeën naast elkaar, nooit verder dan 8 m uit elkaar. Jullie delen 3 levens: pak hartjes voor meer!',
    togetherTitle: 'Samen', togetherDesc: 'Eén grote slee voor twee. Wie voorin zit geeft gas, remt en leunt. Wie achterin zit stuurt. Springen kan allebei!', whoFront: 'Voorin:', inFront: 'Voorin', inBack: 'Achterin',
    dadAria: 'Naam van papa', emmyAria: 'Naam van dochter',
  },
};

// Lists of words that pick a random entry
const LISTS = {
  en: {
    cheers: { 50: 'Warming up!', 100: 'Nice!', 250: 'On fire!', 500: 'Unstoppable!', 750: 'Pro rider!', 1000: 'LEGEND!', master: 'Mountain master!', keep: 'Keep going!' },
    medals: { diamond: ['Diamond', 'Legendary!'], gold: ['Gold', 'Amazing run!'], silver: ['Silver', 'Great run!'], bronze: ['Bronze', 'Nice run!'] },
    pow: {
      crash: [['BONK!', 'red'], ['CRASH!', 'red'], ['KA-POW!', ''], ['OUCH!', 'red'], ['BAM!', '']],
      jump: [['BOING!', 'blue'], ['WHEE!', 'pink'], ['HOP!', 'green'], ['YIPPEE!', 'blue']],
      launch: [['WHOOSH!', 'blue'], ['ZOOM!', 'purple'], ['YEEHAW!', ''], ['SKY HIGH!', 'blue']],
      land: [['THUD!', ''], ['STOMP!', ''], ['BOOM!', 'red']],
      gift: [['YOINK!', 'pink'], ['SWEET!', 'pink'], ['MINE!', 'pink'], ['GOTCHA!', 'green']],
      level: [['FASTER!', 'green'], ['TURBO!', 'purple'], ['VROOOM!', 'green']],
      shield: [['CLANG!', 'purple'], ['BLOCKED!', 'purple']],
      record: [['KA-BOOM!', '']],
      bounce: [['BOING!', 'blue'], ['SPROING!', 'pink'], ['BOUNCE!', 'green']],
      crack: [['WHEW!', 'green'], ['CLEARED!', 'blue'], ['NICE JUMP!', 'green']],
    },
  },
  nl: {
    cheers: { 50: 'Opwarmen!', 100: 'Mooi!', 250: 'Lekker bezig!', 500: 'Niet te stoppen!', 750: 'Profrijder!', 1000: 'LEGENDE!', master: 'Bergmeester!', keep: 'Ga zo door!' },
    medals: { diamond: ['Diamant', 'Legendarisch!'], gold: ['Goud', 'Geweldige rit!'], silver: ['Zilver', 'Super rit!'], bronze: ['Brons', 'Mooie rit!'] },
    pow: {
      crash: [['BOEM!', 'red'], ['KRAK!', 'red'], ['KA-BAF!', ''], ['AU!', 'red'], ['PATS!', '']],
      jump: [['BOING!', 'blue'], ['JOEPIE!', 'pink'], ['HUP!', 'green'], ['JIEHAA!', 'blue']],
      launch: [['ZOEF!', 'blue'], ['WOESJ!', 'purple'], ['JIEHAA!', ''], ['HEMELHOOG!', 'blue']],
      land: [['BONK!', ''], ['STAMP!', ''], ['BOEM!', 'red']],
      gift: [['HEBBES!', 'pink'], ['LEKKER!', 'pink'], ['VAN MIJ!', 'pink'], ['GEPAKT!', 'green']],
      level: [['SNELLER!', 'green'], ['TURBO!', 'purple'], ['VROEEEM!', 'green']],
      shield: [['KLANG!', 'purple'], ['GEBLOKT!', 'purple']],
      record: [['KA-BOEM!', '']],
      bounce: [['BOING!', 'blue'], ['STUITER!', 'pink'], ['HOPSA!', 'green']],
      crack: [['PFIEUW!', 'green'], ['GEHAALD!', 'blue'], ['MOOIE SPRONG!', 'green']],
    },
  },
};

// Dutch names and descriptions for worlds, sleds and abilities (English lives in worlds.js / sleds.js)
const NL_WORLDS = {
  snow: { name: 'Gladde berg', tagline: 'Verse poedersneeuw, dennenbomen en pinguïns.', patchText: '❄️ Glad ijs!' },
  dunes: { name: 'Woestijn', tagline: 'Heet zand, hoge duinen en rollende bolletjes woestijngras.', patchText: '🏜️ Drijfzand! Je gaat langzamer…' },
  junk: { name: 'Schroothoop', tagline: 'Bergen schroot, rollende banden en olievlekken.', patchText: '🛢️ Olievlek!' },
  volcano: { name: 'Vulkaan', tagline: 'Gloeiende lavascheuren, as in de lucht en rollende rotsblokken.', patchText: '🔥 Plakkerige lavakorst! Je gaat langzamer…' },
  candy: { name: 'Snoepland', tagline: 'Glazuurhellingen, lolly’s, gombollen en kleverige siroop.', patchText: '🍯 Kleverige siroop! Je gaat langzamer…' },
  moon: { name: 'De Maan', tagline: 'Weinig zwaartekracht: spring extra hoog over kraters, raketten en aliens!', patchText: '🧊 Maanijs! Glad!' },
};
const NL_SLEDS = {
  classic: { name: 'Houten Slee', desc: 'De trouwe klassieker. Overal goed in.' },
  carpet: { name: 'Vliegend Tapijt', desc: 'Zweeft over zand alsof het vliegt.' },
  cardboard: { name: 'Kartonnen Doos', desc: 'Licht en vlot op sneeuw. Elders wordt hij slap.' },
  bathtub: { name: 'Badkuip', desc: 'Zwaar en stoer: overleeft één botsing.' },
  cart: { name: 'Winkelwagen', desc: 'Ratelt snel over schroot. Wiebelig in zand.' },
  ironing: { name: 'Strijkplank', desc: 'Lang en supersnel, maar lastig te sturen.' },
  hamster: { name: 'Flipflap', desc: 'Een reuzezachte vriend. Trekt cadeaus aan als een magneet!' },
  unicorn: { name: 'Eenhoorn', desc: 'Stuiterig! Blijft lang in de lucht hangen.' },
  door: { name: 'Voordeur', desc: 'Een stevige houten voordeur. Dendert over schroot.' },
  lid: { name: 'Kliko', desc: 'Een grote bak op wieltjes: stuurt het scherpst van allemaal.' },
  kitten: { name: 'Kruimel', desc: 'Glijdt nooit uit: ijs, olie en drijfzand houden haar niet tegen.' },
  dogbed: { name: 'Hondenkussen', desc: 'Groot, zacht en knus. Springt net iets hoger.' },
};
const NL_ABILITIES = { shield: 'Overleeft één botsing', magnet: 'Cadeaumagneet', float: 'Zweefsprongen', grip: 'Glijdt nooit uit' };

export function t(key, vars) {
  let s = STR[lang][key] ?? STR.en[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
  return s;
}
export const list = key => LISTS[lang][key];
export const worldText = (W, field) => (lang === 'nl' && NL_WORLDS[W.id]?.[field]) || W[field];
export const sledText = (s, field) => (lang === 'nl' && NL_SLEDS[s.id]?.[field]) || s[field];
export const abilityLabel = (id, A) => (lang === 'nl' && NL_ABILITIES[id]) || A.label;

export function setLang(l) {
  lang = l === 'en' ? 'en' : 'nl';
  localStorage.setItem(LANG_KEY, lang);
  applyStatic();
}

// Fills in every element in index.html that has a data-i18n attribute
export function applyStatic() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml, { p: '<kbd>P</kbd>', esc: '<kbd>Esc</kbd>' }); });
}
