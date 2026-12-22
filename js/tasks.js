// Tarkov Bingo – Aufgabenliste (fixe Liste)
// Felder:
//   id     eindeutige ID (nie ändern, sonst passen alte Board-Codes nicht mehr)
//   cat    kill | boss | loot | extract | fun | laby
//   lvl    ab welchem Skill-Level die Aufgabe vorkommt: n (Normal) | g (Gut) | e (Extrem)
//   maps   null = jede Map, sonst Liste der Maps, auf denen sie machbar ist
//   v      skalierte Werte je Level, z. B. { n: { n: 10, g: 15, e: 20 } } -> {n} im Text
//   total  true = Wert wird zusätzlich mit der Spielzeit skaliert (Basis 120 min)
//   minTime  Mindest-Spielzeit in Minuten
//   minMaps  Mindestanzahl gewählter Maps
//   flea   true = braucht Flohmarkt -> fällt bei Hardcore weg
//   event  true = nur mit Event-Schalter
//   laby   true = nur wenn Shoreline + Labyrinth gewählt
//   outfit true = {o} wird durch ein Outfit ersetzt
//   weapon  Kategorie aus WEAPONS: {w} wird durch eine zufällige Waffe dieser Kategorie ersetzt
//   bosses  Boss-Aufgabe: Liste der Bosse (für die Boss-Änderung am Ende); 'any' = alle auf den gewählten Maps
//   scaleKeys  welche Werte Team-/Boost-Skalierung bekommen (Standard: nur n)
//   noScale  Werte bleiben genau wie angegeben (keine Team-/Mengen-/Boost-Skalierung)
//   weight   Häufigkeit (1 = normal, 0.35 = seltener)
//   armband / distance  Spezialwerte: Armbinden-Liste {a} / Distanz {d} {d2}
//   rate   Scavs pro 15 Minuten je Level (ersetzt v.n, z. B. Total-Scav-Kills)
//   scav   true = Wert wird mit dem Map-Faktor skaliert (Scav-Dichte, siehe MAP_FACTOR)
//   perMap  true = Aufgabe bekommt eine feste Map ("in einem Raid"); angezeigt, wenn mehrere Maps gewählt sind
//   showMap true = Map wird immer angezeigt (z. B. Old SBIH)
//   raidKills true = "Kills in einem Raid": bei mehreren Maps und 2+ solchen Feldern ×0.75
// Text-Syntax: {n} {m} {o} = Werte, [einzahl|mehrzahl] richtet sich nach {n}.

const ALL_BUT_LABS = ['gz', 'factory', 'customs', 'woods', 'shoreline', 'interchange', 'reserve', 'lighthouse', 'streets'];
const SBIH_MAPS = ['woods', 'reserve', 'shoreline', 'customs', 'lighthouse', 'streets', 'interchange', 'gz'];
const ALL_BUT_FACTORY = ['gz', 'customs', 'woods', 'shoreline', 'interchange', 'reserve', 'lighthouse', 'streets', 'labs'];

// Scav-Dichte je Map (für Scav-Aufgaben)
export const MAP_FACTOR = { interchange: 1.2, streets: 1.2, customs: 1, reserve: 1, lighthouse: 0.75, woods: 0.75, shoreline: 0.75, gz: 0.75, factory: 0.5, labs: 1 };

// Waffen, die man bei Händlern (Prapor, Therapist, Skier, Peacekeeper, Mechanic, Ragman, Jaeger) kaufen kann – ohne Ref und Battle Pass.
// Quelle: tarkov.dev, Stand 17.12.2026 (Basiswaffen der verkauften Presets).
export const WEAPONS = {
  ar: ["9A-91", "AK-101", "AK-102", "AK-103", "AK-104", "AK-105", "AK-12", "AK-308", "AK-74", "AK-74M", "AK-74N", "AKM", "AKMN", "AKMS", "AKMSN", "AKS-74N", "AKS-74U", "AKS-74UB", "AKS-74UN", "AS VAL", "AUG A1", "AUG A3", "G36", "HK 416A5", "M16A1", "M16A2", "M4A1", "MCX", "MDR", "Mk 16", "Mk 17", "Mk47", "NL545 DI", "NL545 GP", "QBZ-191", "RD-704", "SA58", "SPEAR 6.8", "SR-3M", "Type 20", "Velociraptor", "X-17"],
  pistol: ["APB", "APS", "CR 200DS", "CR 50DS", "Desert Eagle L6", "FN 5-7", "FN 5-7 FDE", "Glock 17", "Glock 18C", "Glock 19X", "M1911A1", "M45A1", "M9A3", "MP-443 Grach", "P226R", "PB", "PL-15", "PM", "PM (t)", "SR-1MP", "TT", "USP .45"],
  shotgun: ["590A1", "AA-12 Gen 1", "M3 Super 90", "M870", "MP-133", "MP-153", "MP-155", "MP-43-1C", "MTs-255-12", "Saiga-12K", "Saiga-12K FA", "Sawed-off", "TOZ-106"],
  smg: ["MP5", "MP5K-N", "MP7A1", "MP9", "MPX", "P90", "PP-19-01", "PP-9 Klin", "PP-91 Kedr", "PP-91-01 Kedr-B", "PPSh41", "SR-2M", "UMP 45", "UZI", "UZI PRO Pistol", "Vector .45ACP", "Vector 9x19"],
  sniper: ["AXMC", "DVL-10", "M700", "MP-18", "MXLR", "Mosin Infantry", "Mosin Sniper", "SV-98", "T-5000M", "TRG M10", "VPO-215 Gornostay"],
  carbine: ["ADAR 2-15", "AK-545", "AK-545 Short", "OP-SKS", "SKS", "STM-9", "SVT-40", "Saiga-9", "TX-15 DML", "VPO-101", "VPO-136", "VPO-209"],
  dmr: ["G28", "M1A", "Mk-18 Mjölnir", "RFB", "RSASS", "SR-25", "SVDS", "VSK-94"],
  mg: ["RPD", "RPK-16"],
};

// Bosse: auf welchen Maps sie vorkommen (für Boss-Aufgaben und die Boss-Änderung am Ende)
export const BOSS_MAPS = {
  reshala: ['customs'], killa: ['interchange'], tagilla: ['factory'], sanitar: ['shoreline'], glukhar: ['reserve'],
  shturman: ['woods'], kaban: ['streets'], kollontay: ['streets', 'gz'], goons: ['customs', 'woods', 'shoreline', 'lighthouse'],
  partisan: ['customs', 'woods', 'shoreline', 'lighthouse'], cultist: ['customs', 'woods', 'shoreline', 'factory', 'gz'],
};
// Boss-Änderung: in den letzten 10 % der Spielzeit (+5 % je weiterer Boss-Aufgabe) wird aus der Boss-Aufgabe diese hier.
export const TWISTS = {
  killa: { de: 'Töte {n} Scavs mit dem Maska-Helm', en: 'Kill {n} Scavs wearing the Maska helmet', fr: 'Tue {n} Scavs avec le casque Maska' },
  tagilla: { de: 'Töte {n} Scavs mit der Tagilla-Maske', en: 'Kill {n} Scavs wearing the Tagilla mask', fr: 'Tue {n} Scavs avec le masque de Tagilla' },
  sanitar: { de: 'Töte {n} Scavs, während 2+ Stimulanzien-Effekte aktiv sind', en: 'Kill {n} Scavs while 2+ stimulant effects are active', fr: 'Tue {n} Scavs avec 2+ effets de stimulants actifs' },
  reshala: { de: 'Töte {n} Scavs mit goldener TT und dunkler Brille', en: 'Kill {n} Scavs with a golden TT and dark glasses', fr: 'Tue {n} Scavs avec un TT doré et des lunettes sombres' },
  glukhar: { de: 'Töte {n} Scavs mit einer M1A', en: 'Kill {n} Scavs with an M1A', fr: 'Tue {n} Scavs avec un M1A' },
  shturman: { de: 'Töte {n} Scavs mit einer SVD', en: 'Kill {n} Scavs with an SVD', fr: 'Tue {n} Scavs avec un SVD' },
  goons: { de: 'Töte {n} Scavs mit Birdeyes Rucksack und einer MCX', en: "Kill {n} Scavs wearing Birdeye's backpack and using an MCX", fr: 'Tue {n} Scavs avec le sac de Birdeye et un MCX' },
  partisan: { de: 'Töte {n} Scavs mit einem Unterlauf-Granatwerfer (UBGL)', en: 'Kill {n} Scavs with an underbarrel grenade launcher (UBGL)', fr: 'Tue {n} Scavs avec un lance-grenades sous canon (UBGL)' },
  kaban: { de: 'Töte {n} Scavs mit PKM oder PKP', en: 'Kill {n} Scavs with a PKM or PKP', fr: 'Tue {n} Scavs avec une PKM ou PKP' },
  kollontay: { de: 'Töte {n} Scavs mit Riot-Helm und RPD', en: 'Kill {n} Scavs wearing a riot helmet and using an RPD', fr: 'Tue {n} Scavs avec un casque anti-émeute et une RPD' },
  cultist: { de: 'Wirf ein Kultistenmesser in einen Marked Room', en: 'Throw a cultist knife into a marked room', fr: 'Jette un couteau de cultiste dans une marked room' },
  blackdiv: { de: 'Töte {n} Scavs mit komplett schwarzer Waffe und Ausrüstung', en: 'Kill {n} Scavs with a fully black weapon and gear', fr: 'Tue {n} Scavs avec arme et équipement entièrement noirs' },
};

export const MAPS = [
  { id: 'gz', name: 'Ground Zero' },
  { id: 'factory', name: 'Factory' },
  { id: 'customs', name: 'Customs' },
  { id: 'woods', name: 'Woods' },
  { id: 'shoreline', name: 'Shoreline' },
  { id: 'interchange', name: 'Interchange' },
  { id: 'reserve', name: 'Reserve' },
  { id: 'lighthouse', name: 'Lighthouse' },
  { id: 'streets', name: 'Streets of Tarkov' },
  { id: 'labs', name: 'The Lab' },
];

// Outfits: "classic" = Tracksuit/Predator, "all" = ganze Liste (in den Einstellungen änderbar)
export const OUTFITS_CLASSIC = ['Adik tracksuit', 'Predator Upper'];
// Alle Oberteile (BEAR + USEC, ohne Standard) laut offiziellem Wiki (Tactical clothing), Stand 22.12.2026
export const OUTFITS_ALL = ['BEAR White Collar', 'Green Hawaii shirt', 'Red Hawaii', 'Orange Hawaii', 'Scorpion upper', 'Nocturnal upper', 'MC Black shirt', 'BEAR Senezh upper', 'BEAR Slavianka upper', 'BEAR Three Stripes upper', 'BEAR Arktika upper', 'BEAR Nord upper', 'BEAR Instructor upper', 'BEAR Vacation upper', 'BEAR Watch upper', 'BEAR Cocktail Criminal', 'BEAR Sumrak Reverse Side', 'BEAR Old Guard upper', 'Cultist jacket', 'PMC Operator', 'Snowman t-shirt', 'Grenadier t-shirt', 'BEAR Winter upper', 'Adik tracksuit', 'Rash guard (Cuirass)', 'Rash guard (Tatau)', 'Rash guard (Blue Raven)', 'BEAR QILO Leto', 'BEAR Miami Brushstroke', 'Skeleton longsleeve (Black)', 'Rash guard (Voron)', 'BEAR Lonsdale upper', 'Rash guard (Arena Gladiator)', 'BEAR Marathon upper', 'BEAR Longsleeve Flora', 'BEAR Longsleeve Flecktarn', 'QILO Topographic Blue', 'SBEU Mosquito t-shirt (Olive)', 'Mutkevich t-shirt (White)', 'SBEU Mosquito t-shirt (Coyote)', 'Saiga t-shirt', 'Mutkevich t-shirt (Black)', 'Fucker & Motherfucker t-shirt', 'BEAR Phoenix (Green)', 'Knives Only t-shirt', 'Gladiator t-shirt', 'Rash guard (Ice Dragon)', 'Rash guard (Blue Moss)', 'BEAR Gladiator upper', 'Skeleton longsleeve (Green)', 'Champion upper', 'Rash guard (Arena Warrior)', 'Rash guard (Boomba)', 'BEAR Biotics', 'Champion JP upper', 'BEAR Longsleeve Border EMR', 'QILO Topographic Green', 'Champion Scourge upper', 'BEAR Contractor', 'BEAR Grizzly', 'BEAR SPN upper', 'BEAR Summer Field upper', 'BEAR VOLK', 'FSB Fast Response', 'BEAR OPS MGS', 'BEAR Rash Guard', 'BEAR Classic', 'BEAR Boreas upper', 'BEAR Phoenix', 'BEAR Polo', 'BEAR Ghost Marksman', 'BEAR OPS MGS Black', 'BEAR Sumrak', 'BEAR Black Lynx', 'Predator Upper', 'BEAR Gladiator', 'BEAR Zaslon upper', 'BEAR TIGR upper', 'BEAR Telnik', 'BEAR G99 upper', 'USEC Range Specialist', 'Blue Hawaii shirt', 'USEC Gold Squadron upper', 'USEC ScavTac upper', 'USEC Gen 4 upper', 'USEC Fahrenheit upper', 'USEC Deadly Frog upper', 'USEC Special Ops upper', 'USEC Day Off upper', 'USEC Corsair upper', 'USEC Hangover Avenger', 'USEC Legionnaire Olive', 'USEC Veteran upper', 'USEC Winter upper', 'Rash guard (Gray Raven)', 'USEC QILO Blue Choco Chip', 'USEC Digital Miami', 'USEC Alone in Woods upper', 'USEC Longsleeve Desert Night', 'USEC Longsleeve Brushstroke', 'USEC Deadlift upper', 'USEC Mission (MultiCam)', 'Rash Guard (Tiger Stripe)', 'USEC Gladiator upper', 'Rash guard (Prepare for War)', 'USEC Fullmetal', 'USEC Longsleeve Tiger Stripe', 'USEC PCU Ironsight', 'USEC Aggressor TAC', 'USEC Mission', 'USEC BOSS Delta', 'USEC Adaptive Combat', 'USEC Troubleshooter', 'USEC Sandstone', 'USEC AC Ranger Green upper', 'USEC Softshell Flexion', 'USEC Chameleon', 'USEC Legionnaire upper', 'USEC Commando', 'USEC BOSS Delta MC', 'USEC VEKTOR', 'USEC Cereum', 'USEC Woodland Infiltrator upper', 'USEC Dead Vektor', 'USEC PCS MultiCam', 'USEC TIER2 upper', 'USEC Urban Responder upper', 'USEC Night Patrol'];
// Armbinden laut tarkov.dev, ohne die Ending-Armbinden (For Humanity, Survivor, To Fall in the Darkness)
export const ARMBANDS = ['ARENA', 'Alpha', 'BEAR', 'Beta', 'Blue', 'Candidate', 'DEADSKUL', 'Evasion', 'Green', 'HEAD, EYES Protection', 'Kiba Arms',
  'LOOT Prayer', 'Labs', 'Lighthouse', 'Operator', 'Prestige 1', 'Prestige 2', 'Prestige 3', 'Prestige 4', 'Prestige 5', 'Prestige 6', 'Purple',
  'RFARMY', 'Red', 'Release', 'Rivals 2020', 'SBEU KOMAR Protection', 'TerraGroup', 'Train Hard', 'UNTAR', 'USEC', 'White', 'Yellow',
  'The Unheard', 'Forged In Beta', 'Khorovod'];

export const TASKS = [
  // ---------------- Kills ----------------
  { id: 'hipfire', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen PMC aus der Hüfte (Hipfire)', en: 'Kill a PMC with a hipfire shot', fr: 'Tue un PMC en tir à la hanche' } },
  // Normal: beliebige Armbinde · Gut: 70 % der Armbinden · Extrem: 3 bestimmte ({a} = Liste)
  { id: 'armband', cat: 'kill', lvl: 'n', armband: true, t: {
    de: 'Töte einen PMC mit Armbinde', en: 'Kill a PMC wearing an armband', fr: 'Tue un PMC portant un brassard' }, tl: {
    de: 'Töte einen PMC mit Armbinde: {a}', en: 'Kill a PMC wearing an armband: {a}', fr: 'Tue un PMC portant un brassard : {a}' } },
  { id: 'jumpshot', cat: 'kill', lvl: 'g', t: {
    de: 'Töte einen PMC im Sprung (Jump Shot)', en: 'Kill a PMC while jumping (jump shot)', fr: 'Tue un PMC en sautant (jump shot)' } },
  { id: 'pmc_total', cat: 'kill', lvl: 'n', total: true, v: { n: { n: 4, g: 6, e: 8 } }, t: {
    de: 'Töte insgesamt {n} PMC[|s]', en: 'Kill {n} PMC[|s] in total', fr: 'Tue {n} PMC au total' } },
  { id: 'kills_total', cat: 'kill', lvl: 'n', maps: ALL_BUT_LABS, rate: { n: 5, g: 7, e: 9 }, scav: true, t: {
    de: 'Töte insgesamt {n} Scavs', en: 'Kill {n} Scavs in total', fr: 'Tue {n} Scavs au total' } },
  { id: 'melee_pmc', cat: 'kill', lvl: 'g', t: {
    de: 'Töte einen PMC mit einer Nahkampfwaffe', en: 'Kill a PMC with a melee weapon', fr: 'Tue un PMC avec une arme de mêlée' } },
  { id: 'melee_raid', cat: 'kill', lvl: 'n', perMap: true, raidKills: true, v: { n: { n: 3, g: 5, e: 7 } }, t: {
    de: '{n} Nahkampf-[Kill|Kills] in einem Raid', en: '{n} melee [kill|kills] in one raid', fr: '{n} [élimination|éliminations] en mêlée en un raid' } },
  { id: 'grenade_kill', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen Gegner mit einer Granate', en: 'Kill an enemy with a grenade', fr: 'Tue un ennemi avec une grenade' } },
  { id: 'gunsmith', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen PMC mit einer Gunsmith-Waffe', en: 'Kill a PMC with a Gunsmith build', fr: 'Tue un PMC avec une arme Gunsmith' } },
  { id: 'toz', cat: 'kill', lvl: 'g', t: {
    de: 'Töte einen Boss oder PMC mit TOZ oder Doppelflinte', en: 'Kill a boss or PMC with a TOZ or double barrel', fr: 'Tue un boss ou un PMC avec un TOZ ou un fusil à deux canons' } },
  { id: 'flashlights', cat: 'kill', lvl: 'g', t: {
    de: 'Töte einen PMC mit 4 eingeschalteten Taschenlampen an der Waffe', en: 'Kill a PMC with 4 flashlights switched on', fr: 'Tue un PMC avec 4 lampes allumées sur ton arme' } },
  { id: 'ubgl', cat: 'kill', lvl: 'g', t: {
    de: 'Töte einen PMC mit einem Unterlauf-Granatwerfer (UBGL)', en: 'Kill a PMC with an underbarrel grenade launcher (UBGL)', fr: 'Tue un PMC avec un lance-grenades sous canon (UBGL)' } },
  { id: 'rounds1000', cat: 'kill', lvl: 'n', perMap: true, t: {
    de: 'Verschieße 200 Schuss in einem Raid (RPD/PKP)', en: 'Fire 200 rounds in one raid (RPD/PKP)', fr: 'Tire 200 balles en un raid (RPD/PKP)' } },
  { id: 'ags', cat: 'kill', lvl: 'g', t: {
    de: 'Töte einen Gegner mit dem AGS', en: 'Kill an enemy with the AGS', fr: 'Tue un ennemi avec l\'AGS' } },
  { id: 'participant', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen Mitspieler aus dieser Lobby', en: 'Kill a player from this lobby', fr: 'Tue un joueur de ce salon' } },
  { id: 'outfit', cat: 'kill', lvl: 'g', outfit: true, t: {
    de: 'Töte einen PMC im Outfit „{o}“', en: 'Kill a PMC wearing "{o}"', fr: 'Tue un PMC portant la tenue « {o} »' } },
  { id: 'sbih', cat: 'kill', lvl: 'g', maps: SBIH_MAPS, perMap: true, showMap: true, v: { n: { n: 1, g: 2, e: 3 } }, t: {
    de: 'Old SBIH: {n} PMC-Headshot-[Kill|Kills] mit Repetierer (ohne Mindestdistanz)',
    en: 'Old SBIH: {n} PMC headshot [kill|kills] with a bolt-action (no minimum distance)',
    fr: 'Old SBIH : {n} [élimination|éliminations] de PMC en headshot au fusil à verrou (sans distance minimale)' } },
  { id: 'pistol', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen PMC mit einer Pistole', en: 'Kill a PMC with a pistol', fr: 'Tue un PMC avec un pistolet' } },
  { id: 'shotgun', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen PMC mit einer Schrotflinte', en: 'Kill a PMC with a shotgun', fr: 'Tue un PMC avec un fusil à pompe' } },
  // {d} = Distanz aus dem Regler (Standard 150 m), {d2} = Streets (2/3 davon)
  { id: 'longshot', cat: 'kill', lvl: 'g', distance: true, maps: ['woods', 'lighthouse', 'shoreline', 'customs', 'reserve', 'streets'], t: {
    de: 'Töte einen PMC auf über {d} m (Streets: über {d2} m)', en: 'Kill a PMC from over {d} m (Streets: over {d2} m)', fr: 'Tue un PMC à plus de {d} m (Streets : plus de {d2} m)' } },
  // Bereich [von, bis] wird je Board gelost
  { id: 'pmc_raid', cat: 'kill', lvl: 'n', perMap: true, raidKills: true, v: { n: { n: [2, 2], g: [3, 4], e: [4, 6] } }, t: {
    de: 'Töte {n} PMCs in einem Raid', en: 'Kill {n} PMCs in one raid', fr: 'Tue {n} PMC en un raid' } },
  { id: 'naked_kill', cat: 'kill', lvl: 'n', v: { n: { n: 1, g: 2, e: 3 } }, t: {
    de: 'Töte {n} PMC[|s], ohne Rüstung oder Helm zu tragen', en: 'Kill {n} PMC[|s] without wearing armor or a helmet', fr: 'Tue {n} PMC sans porter d\'armure ni de casque' } },
  { id: 'fir_weapon', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen PMC mit einer Waffe, die du im selben Raid gefunden hast', en: 'Kill a PMC with a weapon you found in the same raid', fr: 'Tue un PMC avec une arme trouvée dans le même raid' } },
  { id: 'cheap_weapon', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen PMC mit einer Waffe unter 50.000 ₽', en: 'Kill a PMC with a weapon worth under 50,000 ₽', fr: 'Tue un PMC avec une arme valant moins de 50 000 ₽' } },
  { id: 'headshots3', cat: 'kill', lvl: 'e', perMap: true, raidKills: true, v: { n: { n: 3, g: 3, e: 3 } }, t: {
    de: 'Töte {n} PMC[|s] per Headshot in einem Raid', en: 'Kill {n} PMC[|s] with headshots in one raid', fr: 'Tue {n} PMC en headshot en un raid' } },
  { id: 'early_kill', cat: 'kill', lvl: 'g', noScale: true, v: { n: { n: 1, g: 1, e: 2 }, m: { n: 3, g: 3, e: 3 } }, t: {
    de: 'Töte {n} PMC[|s] in den ersten {m} Minuten eines Raids', en: 'Kill {n} PMC[|s] in the first {m} minutes of a raid', fr: 'Tue {n} PMC dans les {m} premières minutes d\'un raid' } },
  { id: 'scav_kills_pmc', cat: 'kill', lvl: 'e', t: {
    de: 'Töte als Scav einen PMC', en: 'Kill a PMC as a Scav', fr: 'Tue un PMC en tant que Scav' } },
  { id: 'night_kill', cat: 'kill', lvl: 'g', t: {
    de: 'Töte nachts einen PMC mit Nachtsicht oder Wärmebild', en: 'Kill a PMC at night using NVG or thermal', fr: 'Tue un PMC de nuit avec vision nocturne ou thermique' } },
  { id: 'one_mag', cat: 'kill', lvl: 'g', t: {
    de: 'Töte 2 PMCs mit demselben Magazin', en: 'Kill 2 PMCs with the same magazine', fr: 'Tue 2 PMC avec le même chargeur' } },
  { id: 'scav_raid', cat: 'kill', lvl: 'n', maps: ALL_BUT_LABS, perMap: true, raidKills: true, scav: true, v: { n: { n: 10, g: 20, e: 30 } }, t: {
    de: 'Töte {n} [Scav|Scavs] in einem Raid', en: 'Kill {n} [Scav|Scavs] in one raid', fr: 'Tue {n} [Scav|Scavs] en un raid' } },
  { id: 'scav_heads', cat: 'kill', lvl: 'n', maps: ALL_BUT_LABS, v: { n: { n: 5, g: 8, e: 12 } }, t: {
    de: 'Töte {n} Scavs per Headshot', en: 'Kill {n} Scavs with headshots', fr: 'Tue {n} Scavs en headshot' } },
  { id: 'bolt_action', cat: 'kill', lvl: 'n', t: {
    de: 'Töte einen PMC mit einem Repetiergewehr (Bolt-Action)', en: 'Kill a PMC with a bolt-action rifle', fr: 'Tue un PMC avec un fusil à verrou' } },
  { id: 'spray', cat: 'kill', lvl: 'n', t: {
    de: 'Spray-Kill: Töte einen PMC mit 30+ Schuss aus einer lauten Waffe (ohne Schalldämpfer)',
    en: 'Spray kill: kill a PMC firing 30+ rounds from a loud (unsuppressed) weapon',
    fr: 'Spray : tue un PMC en tirant 30+ balles avec une arme non silencieuse' } },
  { id: 'fracture_kill', cat: 'kill', lvl: 'g', t: {
    de: 'Töte einen PMC, während du einen Knochenbruch hast', en: 'Kill a PMC while you have a fracture', fr: 'Tue un PMC alors que tu as une fracture' } },
  { id: 'knife_finish', cat: 'kill', lvl: 'g', t: {
    de: 'Schieß einen PMC an und erledige ihn mit dem Messer', en: 'Shoot a PMC, then finish them with a knife', fr: 'Blesse un PMC puis achève-le au couteau' } },

  // ---------------- Waffen (kaufbar bei Händlern, Kills über das ganze Spiel) ----------------
  { id: 'weapon_pistol', cat: 'weapon', lvl: 'n', weapon: 'pistol', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 3, g: 3, e: 3 }, m: { n: 20, g: 20, e: 20 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – Pistole: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – pistol: {w}', fr: 'Tue {n} PMC ou {m} Scavs – pistolet : {w}' } },
  { id: 'weapon_ar', cat: 'weapon', lvl: 'n', weapon: 'ar', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 10, g: 10, e: 10 }, m: { n: 50, g: 50, e: 50 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – Sturmgewehr: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – assault rifle: {w}', fr: 'Tue {n} PMC ou {m} Scavs – fusil d\'assaut : {w}' } },
  { id: 'weapon_carbine', cat: 'weapon', lvl: 'n', weapon: 'carbine', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 8, g: 8, e: 8 }, m: { n: 40, g: 40, e: 40 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – Karabiner: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – carbine: {w}', fr: 'Tue {n} PMC ou {m} Scavs – carabine : {w}' } },
  { id: 'weapon_smg', cat: 'weapon', lvl: 'n', weapon: 'smg', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 6, g: 6, e: 6 }, m: { n: 35, g: 35, e: 35 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – MP: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – SMG: {w}', fr: 'Tue {n} PMC ou {m} Scavs – PM : {w}' } },
  { id: 'weapon_shotgun', cat: 'weapon', lvl: 'n', weapon: 'shotgun', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 5, g: 5, e: 5 }, m: { n: 30, g: 30, e: 30 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – Schrotflinte: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – shotgun: {w}', fr: 'Tue {n} PMC ou {m} Scavs – fusil à pompe : {w}' } },
  { id: 'weapon_dmr', cat: 'weapon', lvl: 'n', weapon: 'dmr', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 6, g: 6, e: 6 }, m: { n: 35, g: 35, e: 35 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – DMR: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – DMR: {w}', fr: 'Tue {n} PMC ou {m} Scavs – DMR : {w}' } },
  { id: 'weapon_sniper', cat: 'weapon', lvl: 'n', weapon: 'sniper', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 4, g: 4, e: 4 }, m: { n: 25, g: 25, e: 25 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – Scharfschützengewehr: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – sniper rifle: {w}', fr: 'Tue {n} PMC ou {m} Scavs – fusil de précision : {w}' } },
  { id: 'weapon_mg', cat: 'weapon', lvl: 'n', weapon: 'mg', total: true, scaleKeys: ['n', 'm'], v: { n: { n: 8, g: 8, e: 8 }, m: { n: 45, g: 45, e: 45 } }, t: {
    de: 'Töte {n} PMC[|s] oder {m} Scavs – MG: {w}', en: 'Kill {n} PMC[|s] or {m} Scavs – machine gun: {w}', fr: 'Tue {n} PMC ou {m} Scavs – mitrailleuse : {w}' } },

  // ---------------- Bosse & Spezial-KI ----------------
  { id: 'any_boss', cat: 'boss', bosses: 'any', lvl: 'g', maps: ALL_BUT_LABS, t: {
    de: 'Töte einen beliebigen Boss', en: 'Kill any boss', fr: 'Tue n\'importe quel boss' } },
  { id: 'guards', cat: 'boss', lvl: 'n', maps: ['customs', 'woods', 'shoreline', 'reserve', 'streets', 'lighthouse', 'gz'], v: { n: { n: 3, g: 5, e: 7 } }, t: {
    de: 'Töte {n} Boss-Guards', en: 'Kill {n} boss guards', fr: 'Tue {n} gardes de boss' } },
  { id: 'goon_partisan', cat: 'boss', bosses: ['goons', 'partisan'], lvl: 'g', maps: ['customs', 'woods', 'shoreline', 'lighthouse'], t: {
    de: 'Töte einen Goon (Knight, Big Pipe, Birdeye) oder Partisan', en: 'Kill a Goon (Knight, Big Pipe, Birdeye) or Partisan', fr: 'Tue un Goon (Knight, Big Pipe, Birdeye) ou Partisan' } },
  { id: 'rogues', cat: 'boss', lvl: 'n', maps: ['lighthouse'], v: { n: { n: 1, g: 3, e: 5 } }, t: {
    de: 'Töte {n} [Rogue|Rogues]', en: 'Kill {n} [Rogue|Rogues]', fr: 'Tue {n} [Rogue|Rogues]' } },
  { id: 'raiders', cat: 'boss', lvl: 'g', maps: ['reserve', 'labs'], v: { n: { n: 3, g: 3, e: 5 } }, t: {
    de: 'Töte {n} Raider', en: 'Kill {n} Raiders', fr: 'Tue {n} Raiders' } },
  { id: 'cultist', cat: 'boss', bosses: ['cultist'], weight: 0.35, lvl: 'g', maps: ['customs', 'woods', 'shoreline', 'factory', 'gz'], t: {
    de: 'Töte einen Kultisten', en: 'Kill a Cultist', fr: 'Tue un cultiste' } },
  { id: 'killa_tagilla', cat: 'boss', bosses: ['killa', 'tagilla'], lvl: 'g', maps: ['interchange', 'factory'], t: {
    de: 'Töte Killa oder Tagilla', en: 'Kill Killa or Tagilla', fr: 'Tue Killa ou Tagilla' } },
  { id: 'sanitar', cat: 'boss', bosses: ['sanitar'], lvl: 'g', maps: ['shoreline'], t: {
    de: 'Töte Sanitar', en: 'Kill Sanitar', fr: 'Tue Sanitar' } },
  { id: 'reshala', cat: 'boss', bosses: ['reshala'], lvl: 'g', maps: ['customs'], t: {
    de: 'Töte Reshala', en: 'Kill Reshala', fr: 'Tue Reshala' } },
  { id: 'glukhar', cat: 'boss', bosses: ['glukhar'], lvl: 'g', maps: ['reserve'], t: {
    de: 'Töte Glukhar', en: 'Kill Glukhar', fr: 'Tue Glukhar' } },
  { id: 'shturman', cat: 'boss', bosses: ['shturman'], lvl: 'g', maps: ['woods'], t: {
    de: 'Töte Shturman', en: 'Kill Shturman', fr: 'Tue Shturman' } },
  { id: 'kaban_kollontay', cat: 'boss', bosses: ['kaban', 'kollontay'], lvl: 'g', maps: ['streets', 'gz'], t: {
    de: 'Töte Kaban oder Kollontay', en: 'Kill Kaban or Kollontay', fr: 'Tue Kaban ou Kollontay' } },
  { id: 'ks23_flash', cat: 'boss', bosses: 'any', lvl: 'g', maps: ALL_BUT_LABS, t: {
    de: 'Blende einen Boss mit der KS-23 (Zvezda-Blendpatrone)', en: 'Flashbang a boss with the KS-23 (Zvezda shell)', fr: 'Aveugle un boss avec le KS-23 (cartouche Zvezda)' } },
  { id: 'boss5_event', cat: 'boss', lvl: 'e', event: true, t: {
    de: '5+ Boss-Kills in einem Raid (Event)', en: '5+ boss kills in one raid (event)', fr: '5+ boss tués en un raid (événement)' } },

  // ---------------- Loot ----------------
  { id: 'ledx', cat: 'loot', lvl: 'g', t: {
    de: 'Finde eine LEDX', en: 'Find a LEDX', fr: 'Trouve un LEDX' } },
  { id: 'keycard', cat: 'loot', lvl: 'g', t: {
    de: 'Finde eine Keycard (Access Card)', en: 'Find a keycard (access card)', fr: 'Trouve une keycard (carte d\'accès)' } },
  { id: 'bitcoin', cat: 'loot', lvl: 'n', t: {
    de: 'Finde einen Physical Bitcoin', en: 'Find a Physical Bitcoin', fr: 'Trouve un Physical Bitcoin' } },
  { id: 'gpu', cat: 'loot', lvl: 'e', t: {
    de: 'Finde eine Graphics card', en: 'Find a Graphics card', fr: 'Trouve une Graphics card' } },
  { id: 'roler', cat: 'loot', lvl: 'n', t: {
    de: 'Finde eine Roler Submariner oder ein Tetriz', en: 'Find a Roler Submariner or a Tetriz', fr: 'Trouve une Roler Submariner ou un Tetriz' } },
  { id: 'collector', cat: 'loot', lvl: 'n', perMap: true, v: { n: { n: 1, g: 3, e: 5 } }, t: {
    de: 'Finde {n} Collector-[Item|Items] (Kappa) in einem Raid', en: 'Find {n} Collector [item|items] (Kappa) in one raid', fr: 'Trouve {n} [objet|objets] Collector (Kappa) en un raid' } },
  { id: 'marked_room', cat: 'loot', lvl: 'g', maps: ['customs', 'reserve', 'streets', 'lighthouse'], t: {
    de: 'Loote einen Marked Room', en: 'Loot a marked room', fr: 'Fouille une salle marquée (marked room)' } },
  { id: 'value500', cat: 'loot', lvl: 'g', flea: true, t: {
    de: 'Extracte mit einem Item über 250.000 ₽ (Flohmarktwert)', en: 'Extract with an item worth over 250,000 ₽ (flea value)', fr: 'Extrais avec un objet valant plus de 250 000 ₽ (prix du marché)' } },
  { id: 'pmc_gear', cat: 'loot', lvl: 'n', t: {
    de: 'Extracte mit Waffe und Rucksack eines PMCs, den du getötet hast', en: 'Extract with the weapon and backpack of a PMC you killed', fr: 'Extrais avec l\'arme et le sac d\'un PMC que tu as tué' } },
  { id: 'ms2000', cat: 'loot', lvl: 'n', t: {
    de: 'Platziere einen MS2000-Marker an der vorher abgesprochenen Stelle', en: 'Place an MS2000 marker at the spot agreed beforehand', fr: 'Place un marqueur MS2000 à l\'endroit convenu à l\'avance' } },
  { id: 'craft_6b47', cat: 'loot', lvl: 'n', minTime: 60, t: {
    de: 'Crafte eine 6B47 aus Found-in-Raid-Items', en: 'Craft a 6B47 using found-in-raid items', fr: 'Fabrique un 6B47 avec des objets found-in-raid' } },

  // ---------------- Extracts & Raid ----------------
  { id: 'coop_extract', cat: 'extract', lvl: 'n', maps: ['customs', 'woods', 'shoreline', 'interchange', 'reserve', 'lighthouse', 'streets'], t: {
    de: 'Freunde dich mit einem Spieler-Scav an (Co-op-Extract)', en: 'Befriend a player Scav (co-op extract)', fr: 'Coopère avec un Scav joueur (extraction co-op)' } },
  { id: 'car_extract', cat: 'extract', lvl: 'n', maps: ['customs', 'woods', 'interchange', 'shoreline', 'streets'], t: {
    de: 'Nimm einen Auto-Extract (V-Ex)', en: 'Take a car extract (V-Ex)', fr: 'Prends une extraction en voiture (V-Ex)' } },
  { id: 'flare2', cat: 'extract', lvl: 'g', minTime: 60, t: {
    de: 'Nimm 2 Flare-Extracts', en: 'Take 2 flare extracts', fr: 'Prends 2 extractions par fusée' } },
  { id: 'transit', cat: 'extract', lvl: 'n', t: {
    de: 'Nutze einen Transit zu einer anderen Map', en: 'Use a transit to another map', fr: 'Utilise un transit vers une autre carte' } },
  { id: 'cond_extract', cat: 'extract', lvl: 'g', t: {
    de: 'Nimm einen Extract mit Bedingung (Schalter, Item oder ohne Rucksack)', en: 'Take a conditional extract (switch, item or no backpack)', fr: 'Prends une extraction conditionnelle (interrupteur, objet ou sans sac)' } },
  { id: 'survive3', cat: 'extract', lvl: 'g', minTime: 90, t: {
    de: 'Überlebe 3 Raids in Folge', en: 'Survive 3 raids in a row', fr: 'Survis à 3 raids d\'affilée' } },
  { id: 'late_extract', cat: 'extract', lvl: 'n', t: {
    de: 'Extracte in den letzten 5 Minuten der Raidzeit', en: 'Extract in the last 5 minutes of raid time', fr: 'Extrais dans les 5 dernières minutes du raid' } },
  { id: 'factory_night', cat: 'extract', lvl: 'n', maps: ['factory'], t: {
    de: 'Überlebe einen Nacht-Raid auf Factory', en: 'Survive a night raid on Factory', fr: 'Survis à un raid de nuit sur Factory' } },
  { id: 'labs_survive', cat: 'extract', lvl: 'g', maps: ['labs'], t: {
    de: 'Überlebe einen Raid auf The Lab', en: 'Survive a raid on The Lab', fr: 'Survis à un raid sur The Lab' } },
  { id: 'get_kill_4maps', cat: 'extract', lvl: 'g', minTime: 90, minMaps: 4, t: {
    de: 'Hol dir je 1 PMC-Kill auf 4 verschiedenen Maps', en: 'Get 1 PMC kill on each of 4 different maps', fr: 'Fais 1 élimination de PMC sur 4 cartes différentes' } },
  { id: 'blacked', cat: 'extract', lvl: 'n', v: { n: { n: 1, g: 2, e: 3 } }, t: {
    de: 'Extracte mit {n} geschwärzten [Körperteil|Körperteilen]', en: 'Extract with {n} blacked-out body [part|parts]', fr: 'Extrais avec {n} [partie|parties] du corps [détruite|détruites]' } },
  { id: 'chicken_nugget', cat: 'extract', lvl: 'g', t: {
    de: 'Chicken Nugget: Extracte, während nur noch Kopf und Thorax nicht geschwärzt sind', en: 'Chicken Nugget: extract with only head and thorax not blacked out', fr: 'Chicken Nugget : extrais avec seulement la tête et le thorax non détruits' } },
  { id: 'pistol_raid', cat: 'kill', lvl: 'g', maps: ALL_BUT_FACTORY, perMap: true, raidKills: true, v: { n: { n: 1, g: 1, e: 2 } }, t: {
    de: 'Pistol-Only-Raid: {n} [Kill|Kills] in einem Raid nur mit Pistole', en: 'Pistol-only raid: get {n} [kill|kills] in one raid using only a pistol', fr: 'Raid au pistolet uniquement : {n} [élimination|éliminations] en un raid avec seulement un pistolet' } },
  { id: 'armorless_raid', cat: 'kill', lvl: 'g', maps: ALL_BUT_FACTORY, perMap: true, raidKills: true, v: { n: { n: 1, g: 1, e: 2 } }, t: {
    de: 'Raid ohne Rüstung: {n} [PMC-Kill|PMC-Kills] in einem Raid ohne Rüstung', en: 'No-armor raid: get {n} PMC [kill|kills] in one raid without armor', fr: 'Raid sans armure : {n} [élimination|éliminations] de PMC en un raid sans armure' } },

  // ---------------- Fun & Pech-Felder ----------------
  { id: 'moonshine', cat: 'fun', lvl: 'n', t: {
    de: 'Trink Moonshine im Raid und extracte', en: 'Drink Moonshine in raid and extract', fr: 'Bois du Moonshine en raid et extrais' } },
  { id: 'fall_death', cat: 'fun', lvl: 'n', t: {
    de: 'Stirb an Fallschaden', en: 'Die to fall damage', fr: 'Meurs d\'une chute' } },
  { id: 'grenade_death', cat: 'fun', lvl: 'n', t: {
    de: 'Stirb durch eine gegnerische Granate (nicht deine eigene)', en: 'Die to an enemy grenade (not your own)', fr: 'Meurs d\'une grenade ennemie (pas la tienne)' } },
  { id: 'die_600h', cat: 'fun', lvl: 'n', t: {
    de: 'Stirb gegen einen PMC mit unter 600 Spielstunden', en: 'Die to a PMC with under 600 hours played', fr: 'Meurs contre un PMC avec moins de 600 h de jeu' } },
  { id: 'armpit_death', cat: 'fun', lvl: 'n', t: {
    de: 'Stirb durch einen Treffer in den Hals', en: 'Die to a neck shot', fr: 'Meurs d\'une balle dans le cou' } },

  // ---------------- Labyrinth (nur mit Shoreline + Schalter) ----------------
  { id: 'laby_extract', cat: 'laby', lvl: 'g', maps: ['shoreline'], laby: true, t: {
    de: 'Extracte aus dem Labyrinth', en: 'Extract from the Labyrinth', fr: 'Extrais du Labyrinthe' } },
  { id: 'laby_kills', cat: 'laby', lvl: 'g', maps: ['shoreline'], laby: true, v: { n: { n: 2, g: 2, e: 4 } }, t: {
    de: 'Töte {n} Gegner im Labyrinth', en: 'Kill {n} enemies in the Labyrinth', fr: 'Tue {n} ennemis dans le Labyrinthe' } },
];
