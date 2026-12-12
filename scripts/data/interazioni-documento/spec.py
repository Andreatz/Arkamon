# -*- coding: utf-8 -*-
"""Schedatura del documento INTERAZIONI.pdf (1 dicembre 2026), mappa per mappa.

Ogni voce: punto (numero della foto «Interazioni»), tipo, titolo, testi e dati di gioco.
Le chiavi delle mappe sono gli identificatori del gioco DOPO il riallineamento delle pitture
(Percorso_13 = pittura «Percorso_13.png», Percorso_14 = «Percorso_14.png», Percorso_15 = Parte 1,
Via_Vittoria_3 = Parte 2).

Tipi:
  npc      dialogo con un personaggio (ritratto)          npc=nome per i ritratti
  place    luogo o oggetto senza personaggio (cartello, lapide, giornale nel cestino)
  trainer  battaglia con un allenatore del Database        tid
  gym      battaglia col Capopalestra                      tid
  item     oggetto a terra (una volta per la partita)      items
  shop     Arkastore
  safari   cespuglio del Safari (richiede la medaglia)     bush, gym
  bush     cespuglio                                       bush
  news     edicola (200 monete; l'articolo resta privato)
  vendor   venditore: paga monete, ricevi un oggetto       price, items
  event    evento all'arrivo
  hold     fermo                                           turns
"""

R = {}  # mapId -> list of entries
NOTES = {}  # mapId -> note per l'elenco (cose non inserite o adattate)

def E(**kw):
    return kw

# Battute comuni ---------------------------------------------------------------
GIORNALE_IERI = ("EDIZIONE DI IERI — Tensione a Milano e cantieri al Nord: giornata difficile per i viaggiatori.\n"
    "MILANO / PORDENONE — Continuano le segnalazioni di piccoli tafferugli nei pressi delle stazioni della Lombardia, "
    "dove gruppi sempre più rumorosi legati al movimento «Towers» protestano contro il sistema delle palestre.\n"
    "Disagi anche per chi viaggia verso l'Emilia: diverse linee ferroviarie intorno a Piacenza resteranno chiuse a lungo "
    "per importanti lavori di ampliamento.\n"
    "In chiusura, cronaca curiosa dal Friuli: a Pordenone una cornacchia particolarmente aggressiva continua a prendere di mira "
    "i passanti in centro, provocando un crollo delle prenotazioni turistiche.")

VOLANTINO_BICI = ("VOLANTINO NEGOZIO BICI & MONOPATTINO — «Stanco di consumare le suole sui percorsi d'Italia? Passa a trovarci nelle "
    "nostre sedi di Piacenza, Torino, Civitavecchia e tante altre città! Consegna 5 di questi volantini ai cittadini interessati "
    "sparsi per il Paese e potrai scegliere il tuo mezzo di trasporto gratuito: BICICLETTA, movimento ×2 nei percorsi; "
    "MONOPATTINO, movimento ×2 in città!»")

def flyer_npc(punto, slug, minigame=False):
    text = ("Un cittadino milanese fa il difficile: prima di prendere il volantino ti propone il gioco «Affare o Fuffa» per capire se "
            "lo stai truffando. Reggi il gioco per due turni e lo accetta.") if minigame else \
           "Un cittadino si mostra interessato al negozio di bici e monopattini: fermati a chiacchierare per due turni e prenderà un volantino."
    return E(p=punto, k='flyer', slug=slug, title='Volantino del negozio', npc='Cittadino interessato al volantino', text=text,
             outcome='Il cittadino prende il volantino e ti lascia una ricevuta del negozio.')

def bike_shop(punto, city):
    return [
        E(p=punto, k='place', slug='negozio-bici', npc='Commessa Bici & Monopattino', title='Negozio Bici & Monopattino',
          text=('Filiale ufficiale del negozio. Consegna 5 volantini ai cittadini interessati: con 5 ricevute ritiri gratis '
                'la Bicicletta (movimento ×2 nei percorsi) oppure il Monopattino (movimento ×2 in città).'), repeatable=True),
        E(p=punto, k='bike_reward', slug='premio-bici', npc='Commessa Bici & Monopattino', title='Ritira la Bicicletta', item='bicycle'),
        E(p=punto, k='bike_reward', slug='premio-monopattino', npc='Commessa Bici & Monopattino', title='Ritira il Monopattino', item='scooter'),
    ]

def edicola(punto, article, title='Edicola', teaser='Il giornale di oggi costa 200 monete. L’articolo lo legge solo chi lo compra.'):
    return E(p=punto, k='news', slug='edicola', title=title, text=teaser, outcome=article)

def market(punto, extra=None):
    return E(p=punto, k='shop', slug='market', title='Arkamarket')

def safari(punto, city, gym, letters):
    return [E(p=punto, k='safari', slug=f'safari-{b.lower()}', title=f'Safari · zona {b}', bush=b, gym=gym,
              text='Nel Safari si cattura solo dopo aver battuto la palestra della città.') for b in letters]

def item(punto, name, items):
    return E(p=punto, k='item', slug='oggetto', title=f'Oggetto a terra: {name}', items=items)

def bushes(pairs):
    return [E(p=p, k='bush', slug=f'cespuglio-{b.lower()}', title=f'Cespuglio {b}', bush=b) for p, b in pairs]

def vendor(punto, what='Profumo speciale', price=300):
    # Il «Retino» del documento è il Profumo speciale (precisazione dell'utente del 2 dicembre 2026).
    return E(p=punto, k='vendor', slug='venditore', title=f'Venditore ambulante · {what}', npc='Venditore ambulante',
             text=f'Vende il {what}: permette di esplorare di nuovo un cespuglio e ritentare una cattura. Costa {price} monete.',
             price=price, items={'special-scent': 1})

# 3 dicembre 2026 (decisione dell'utente): nei Percorsi 1, 2, 6, 7, 9 e 13 non si incontrano più i membri senza nome.
# 4 dicembre 2026 (decisione dell'utente): il gruppo non esiste più nel gioco; Zeccarossa, Six, Juddepi, Ggino, Vincent
# e Aut (Percorso 2, punto 40 del documento) sono individui singoli, con id nuovi.
REMOVED_IDS = ({f'doc-percorso-{n}-sinistri-6' for n in (1, 2, 6, 7, 9, 13)}
               | {f'doc-percorso-{n}-sinistri-6' for n in (4, 5, 10, 12, 14)}
               # 8 dicembre 2026 (notte): la telefonata della gara si sposta sul Percorso 12.
               | {'doc-percorso-10-telefonata-prof'})


def wanderer(punto, nome, text):
    """Uno dei sei «scappati di casa» di cui parla Vigno: un individuo, non un gruppo."""
    return E(p=punto, k='npc', slug=nome.lower(), title=nome, npc=nome, text=text)

# ---------------------------------------------------------------------------
# VENEZIA
R['Venezia'] = [
    E(p=41, k='trainer', tid=201, slug='mascherato-1', title='Allenatore Mascherato', npc='Mascherato 1 (MS1)',
      text='Un allenatore con la maschera ti sfida in disparte.',
      outcome='«Ogni Arkamon appartiene a uno degli otto tipi: Fuoco, Elettro, Acqua, Erba, Oscurità, Psico, Terra e Normale. Ognuno ha forze e debolezze: studia bene la tabella degli Appunti.»'),
    E(p=11, k='trainer', tid=202, slug='mascherata-2', title='Allenatrice Mascherata', npc='Mascherata 2 (MS2)',
      text='Un’allenatrice mascherata ti chiama sottovoce.',
      outcome='«Te lo dico in privato: il capopalestra di Venezia usa Arkamon di tipo Normale, e ne ha soltanto 2.»'),
    E(p=28, k='place', slug='cattedrale', title='Cattedrale',
      text='Osservi gli antichi affreschi e parli con i custodi.',
      outcome='«I veri Arkamon Leggendari della nostra terra sono 4: 2 sono Draghi e 2 sono Alieni.»'),
    E(p=21, k='place', slug='cinema', title='Cinema', repeatable=True,
      text='Una fila chilometrica blocca l’ingresso: «Inutile provare a entrare, il cinema è tutto esaurito perché è appena uscito il nuovo Avengers!»'),
    E(p=7, k='npc', slug='safari', title='Passante informato', npc='Passante del Safari', repeatable=True,
      text='«Conoscete il Safari? È una zona speciale delle città più grandi, ma attenzione: lì potete catturare Arkamon solo se avete già battuto la palestra della città!»'),
    market(36),
    E(p=36, k='place', slug='volantino-market', title='Volantino ufficiale Arkamarket', repeatable=True,
      text=('«Allenatore alle prime armi? Non uscire impreparato! Nei nostri Market trovi tutto il necessario per sopravvivere in battaglia: '
            'Pozioni per rimetterti in sesto sul campo e Sacchettini per allargare la tua squadra! RICORDA: gli strumenti si usano SOLO durante la lotta! '
            'GRANDE CONCORSO NAZIONALE: ogni 500 clienti in uno dei nostri punti vendita selezionati, il fortunato vincitore riceve un BUONO SCONTO '
            'per 1 oggetto base GRATIS! Corri nel prossimo Market di Piacenza, potresti essere tu il 500esimo!»')),
    edicola(50, ('«Milano, tumulti e risse — Cosa stanno facendo gli allenatori di Arkamon?» La città continua a essere teatro di tensioni: '
                 'nelle ultime settimane si sono intensificati i tumulti in diversi quartieri, con risse che coinvolgono sempre più gli Arkamon. '
                 'L’ultima segnalazione arriva dalla metropolitana, dove un gruppo di fan di Towers ha creato scompiglio per la percepita mancanza '
                 'di sicurezza nei trasporti pubblici: la tensione è degenerata in una rissa che ha richiesto l’intervento delle forze dell’ordine '
                 'e del capopalestra di Milano. Molti si chiedono se i leader delle varie fazioni stiano frenando la violenza o se, al contrario, '
                 'alimentino le tensioni. La speranza è che, come nelle lotte in palestra, strategia e rispetto prevalgano sul caos.')),
    E(p=3, k='place', slug='cestino', title='Cestino dei rifiuti',
      text='Frugando nel cestino trovi gratis il giornale di ieri.', outcome=GIORNALE_IERI),
    E(p=34, k='event', slug='poggio', title='Poggio esce dalla palestra', npc='Poggio (rivale)',
      text=('Dalla palestra esce Poggio e scoppia a ridere: «Vi presentate davvero davanti a una palestra con un solo Arkamon a testa? '
            'Siete proprio dei poracci. Tenete, fatevi l’elemosina: 10 Sacchettini a testa. Uscite dalla città e andate al Percorso 1 '
            'a catturare qualche altro Arkamon prima di rendervi ridicoli.»'), reward={'sacchettino': 10},
      # 5 dicembre 2026 (decisione dell'utente): esce una volta sola e dà 10 Sacchettini a entrambi i giocatori.
      scope='shared', both_reward=True),
    E(p=34, k='gym', tid=203, slug='palestra', title='Palestra di Venezia · Pelle', npc='Pelle (Capopalestra)',
      text='Pelle ti aspetta con due Arkamon di tipo Normale.'),
    *safari(24, 'Venezia', 203, 'AB'),
    item(12, 'Pozione', {'potion': 1}), item(31, 'Pozione', {'potion': 1}), item(32, 'Sacchettino', {'sacchettino': 1}),
]
NOTES['Venezia'] = ['Pallini d’interazione 13, 18, 38, 44, 53 della foto: il documento non ha altre battute per Venezia.',
                    'Regole della palestra (tentativi e attesa): restano al Master.']

# PERCORSO 1
R['Percorso_1'] = [
    E(p=9, k='trainer', tid=204, slug='alvise', title='Alvise, seguace', npc='Alvise seguace',
      text='Alvise ti sfida.', outcome='«Ogni tipo ha forze e debolezze: un Arkamon Acqua spegne il Fuoco, l’Erba assorbe l’Acqua… impara la tabella e vincerai.»'),
    E(p=16, k='trainer', tid=205, slug='bianca', title='Bianca, seguace', npc='Bianca seguace',
      text='Bianca ti sfida.', outcome='«Lo sapevi? In questo percorso vivono 4 specie selvatiche.»'),
    E(p=30, k='trainer', tid=206, slug='veronica', title='Veronica, seguace', npc='Veronica seguace',
      text='Veronica ti sfida.', outcome='«La strada per Roma è chiusa: non provarci neanche.»'),
    E(p=48, k='trainer', tid=207, slug='daniele', title='Daniele, seguace', npc='Daniele seguace',
      text='Daniele ti sfida.', outcome='«Esistono 3 tipologie di Arkamon: difensivi, bilanciati e offensivi.»'),
    vendor(40),
    *bushes([(7, 'A'), (12, 'B'), (33, 'C'), (44, 'D')]),
    item(18, 'Pozione', {'potion': 1}), item(25, 'Sacchettino', {'sacchettino': 1}),
    item(35, 'Pozione', {'potion': 1}), item(42, 'Sacchettino', {'sacchettino': 1}),
]
NOTES['Percorso_1'] = ['Il «Retino» del documento è il Profumo speciale: il venditore lo vende a 300 monete (prezzo provvisorio, «a scelta del Master»).',
                       'Il personaggio senza nome al 5 è tolto (decisione dell’utente del 3 dicembre 2026).']

NOTES['Percorso_2'] = ['Aut al 40 (punto 40 del documento): un individuo col passamontagna, battuta mia (4 dicembre 2026).']

# PIACENZA
R['Piacenza'] = [
    E(p=19, k='trainer', tid=208, slug='antonino', title='Antonino, operaio', npc='Antonino operaio',
      text='«Qui non si passa! La strada è chiusa perché ci sono diverse linee ferroviarie in costruzione in tutta la provincia.»'),
    E(p=56, k='trainer', tid=209, slug='giustina', title='Giustina, la vecchietta', npc='Giustina la vecchietta',
      text='Giustina ti sfida.', outcome='«Ci sono Arkamon che hanno due stadi evolutivi, altri che ne hanno uno solo e altri ancora che non evolvono affatto.»'),
    E(p=9, k='trainer', tid=210, slug='fausto', title='Fausto, il vecchietto', npc='Fausto il vecchietto',
      text='Fausto ti sfida.', outcome='«Il capopalestra di Milano ha 3 Arkamon.»'),
    E(p=30, k='trainer', tid=211, slug='eleonora', title='Eleonora, volantini', npc='Eleonora (volantini)',
      text='Eleonora distribuisce pubblicità davanti al negozio locale e ti sfida.'),
    # 11 dicembre 2026 (richiesta dell'utente): basta che uno dei due parli con Eleonora, i volantini li ricevono entrambi.
    E(p=30, k='flyer_start', slug='volantini', title='Prendi i 5 volantini', npc='Eleonora (volantini)', text=VOLANTINO_BICI,
      outcome='Eleonora consegna 5 volantini a ciascun giocatore, da distribuire ai cittadini interessati lungo il viaggio.',
      scope='shared', both_reward=True),
    market(4),
    E(p=4, k='place', slug='cliente-500', title='Il 500° cliente', scope='shared',
      text='Il primo che entra nel Market fa scattare i coriandoli: è il 500° cliente!',
      outcome='Vinci il buono sconto: 1 oggetto base gratis (Sacchettino).', reward={'sacchettino': 1}),
    E(p=6, k='npc', slug='cliente-499', title='Cliente arrabbiato', npc='Il 499° cliente', repeatable=True,
      text='«Cazzo, ero il 499esimo cliente del market! Per poco non ho preso il buono sconto!»'),
    E(p=47, k='news', slug='edicola', title='Edicola',
      text='Vendono a caro prezzo «l’edizione della scorsa volta»: 200 monete.', outcome=GIORNALE_IERI + '\n\n(È esattamente il giornale di ieri che a Venezia si trovava gratis nel cestino.)'),
    E(p=16, k='npc', slug='avviso-edicola', title='Passante', npc='Passante dell’edicola', repeatable=True,
      text='«Non andare all’edicola, a meno che non hai comprato il giornale di ieri: ti scammano e basta.»'),
    E(p=21, k='npc', slug='piazza-cavalli', title='Piazza Cavalli', npc='Guida turistica anziana', repeatable=True,
      text=('«Hai visto i portici e le statue di Piazza Cavalli? Te li consiglio molto!» Un’anziana guida turistica racconta che i due '
            'cavalieri di bronzo vegliano sulla città da secoli.')),
    *bike_shop(35, 'Piacenza'),
    # 7 dicembre 2026 (sera): dopo la telefonata del Prof. si sveglia Fausto, che porta alla torre di Giovi (documento: «svegliano Fausto
    # a Piacenza»). Battuta mia, dal riassunto del documento.
    E(p=9, k='npc', slug='fausto-sveglio', title='Fausto si sveglia', npc='Fausto il vecchietto', scope='shared',
      req=['Nascondiglio_Team_Towers:chiamata-sigilli'],
      text='Fausto sonnecchia sulla solita panchina. Lo scuotete piano finché apre un occhio.',
      outcome=('Fausto: «Eh? La terra ha tremato fin qui, stanotte… Allora è vero: il sigillo della vecchia torre ferroviaria si è svegliato. '
               'Andate da Giovi, alla torre in fondo alla piazza: vi sta aspettando da anni, quel testardo.»')),
    E(p=43, k='riddle', slug='gildbird', title='Torre sigillata · Gildbird', npc='Giovi (guardiano di Gildbird)', scope='shared', req=['fausto-sveglio'],
      locked='La vecchia torre ferroviaria è chiusa da un lucchetto dorato ossidato su cui nessuno riesce a intervenire.',
      text=('«Io sono Giovi, il guardiano designato di Gildbird, e custodisco il primo dei tre frammenti di Triniton. Le antiche scritture '
            'parlano di quattro Leggendari: due Draghi figli della terra e delle tempeste, e due Alieni giunti da oltre le stelle. Quando i '
            'Draghi si scontrarono, un antico allenatore intrecciò la luce dell’alba, il calore della terra e il respiro del mare e diede vita '
            'a Triniton, il Custode dell’Equilibrio. Prima di scomparire Triniton si divise in tre frammenti: Gildbird qui a Piacenza, Redkorg '
            'a Civitavecchia con Poky, Bluewing a Reggio Calabria con Fabio. Gildbird non risponde alla forza bruta: risolvete tre indovinelli.\n'
            '1. Sono una parola di sei lettere che descrive la lucentezza delle ali di Gildbird. Se mi togli la prima lettera divento un pesce; '
            'se togli anche la seconda divento ciò che paga chi compra a credito. Che parola sono?\n'
            '2. Tre scrigni: solo uno contiene una Piuma d’Oro. Sul primo: «La Piuma d’Oro è qui». Sul secondo: «La Piuma d’Oro NON è qui». '
            'Sul terzo: «La Piuma d’Oro non è nel primo scrigno». Una sola frase è vera: dove si trova la Piuma?\n'
            '3. Più ne perdi e più ne guadagni; nessuno può trattenermi ma tutti provano a misurarmi; trasformo la pietra in polvere e i giovani '
            'in vecchi, ma davanti ai leggendari sembro fermarmi. Cosa sono?»'),
      outcome=('«Avete dimostrato una mente degna! Il sigillo d’oro si è spezzato… Gildbird si leva in volo verso le nuvole! Attenderà lassù '
               'che i suoi fratelli siano liberi.»'),
      solutions='DORATA (ORATA, RATA) · nel secondo scrigno · il Tempo'),
    E(p=32, k='npc', slug='guida-palestra', title='Passante', npc='Passante', repeatable=True,
      text='«Qui non c’è nessuna palestra, quella più vicina è a Milano!»'),
    E(p=42, k='npc', slug='guida-uscita', title='Passante', npc='Passante', repeatable=True,
      text='«A nord si trova l’uscita verso il Percorso 2.»'),
    E(p=49, k='npc', slug='guida-esplora', title='Passante', npc='Passante', repeatable=True,
      text='«Hai esplorato tutto? Perché ti stai avvicinando all’uscita!»'),
    item(23, 'Antidoto', {'antidote': 1}), item(26, 'Antiparalisi', {'paralysis-heal': 1}),
    item(37, 'Sveglia', {'awakening': 1}), item(45, 'Pozione', {'potion': 1}),
]
NOTES['Piacenza'] = ['Antonino, Giustina, Fausto ed Eleonora vanno ai pallini 19, 56, 9 e 30 della foto nell’ordine del documento: da confermare.',
                     'L’Antidoto «tra le colonne di Piazza Cavalli» è uno dei quattro oggetti della foto (23).',
                     'Buono del 500° cliente: «1 oggetto base a scelta», nel gioco un Sacchettino.',
                     '7 dicembre 2026 (sera): dopo la telefonata del Prof. (uscita dell’Etna) si sveglia Fausto (9), che apre la torre di Giovi (43). Battuta di Fausto mia.']

# PERCORSO 2
R['Percorso_2'] = [
    E(p=19, k='trainer', tid=212, slug='alberto', title='Alberto, lavoratore', npc='Alberto lavoratore',
      text='Alberto ti sfida vicino al bivio.', outcome='«La strada per il Percorso 4 è temporaneamente chiusa per i casini di Milano.»'),
    E(p=12, k='trainer', tid=215, slug='angelo', title='Angelo, studente', npc='Angelo studente',
      text='Angelo ti sfida.', outcome='«Il capopalestra di Milano usa Arkamon di tipo Erba.»'),
    E(p=7, k='trainer', tid=213, slug='francesca', title='Francesca, manager', npc='Francesca manager',
      text='Francesca ti sfida.', outcome='«Il primo Arkamon del capopalestra di Milano è Weedrug.»'),
    E(p=36, k='trainer', tid=214, slug='rosa', title='Rosa, fioraia', npc='Rosa fioraia',
      text='Rosa ti sfida.', outcome='«L’Arkamon più forte del capopalestra di Milano è Leafrex.»'),
    wanderer(40, 'Aut', 'Una figura col passamontagna ti sbarra la strada, ti fissa per un lungo istante e sparisce tra gli alberi.'),
    *bushes([(9, 'A'), (26, 'B'), (15, 'C'), (31, 'D')]),
    item(17, 'Pozione', {'potion': 1}), item(22, 'Profumo speciale', {'special-scent': 1}),
    item(24, 'Sveglia', {'awakening': 1}), item(38, 'Antiparalisi', {'paralysis-heal': 1}), item(43, 'Antidoto', {'antidote': 1}),
]

# MILANO
R['Milano'] = [
    E(p=49, k='trainer', tid=217, slug='valeria', title='Valeria, guida turistica', npc='Valeria guida turistica',
      text=('«Benvenuti a Milano! Se vi piacciono le leggende metropolitane, si dice che Voider, una creatura misteriosa di cui nessuno '
            'conosce l’origine, si nasconda lassù tra le montagne sopra Milano… ma al momento i sentieri alpini sono inaccessibili.»')),
    E(p=33, k='trainer', tid=216, slug='salvatore', title='Salvatore, turista maleducato', npc='Salvatore turista maleducato', coins={'win': 0, 'loss': -200},
      text='Un turista arrogante e nervosissimo dopo i disagi nella metropolitana blocca il passaggio e ti sfida.',
      outcome='«L’Erba soffre il Fuoco, e lo sanno tutti!»'),
    E(p=12, k='trainer', tid=218, slug='luca', title='Luca del Team Towers', npc='Luca (Team Towers)', req_gyms=[203],
      text='«Guardali, Matteo! Un altro paio di burattini del sistema delle palestre!»',
      outcome='Sconfitto, Luca borbotta che «a Milano il piano è già in ritardo per colpa del capopalestra» e sparisce tra i vicoli.'),
    E(p=22, k='trainer', tid=219, slug='matteo', title='Matteo del Team Towers', npc='Matteo (Team Towers)', req_gyms=[203],
      text=('«Siete solo vittime della fretta moderna! Le vostre lotte lampo sono un insulto agli Arkamon. Spazzeremo via tutte le palestre '
            'e restituiremo al mondo la vera arte della battaglia, fatta di pazienza, studio e strategia!»'),
      outcome='Sconfitto, Matteo se ne va di corsa insieme a Luca.'),
    E(p=19, k='gym', tid=220, slug='palestra', title='Palestra di Milano · Dimitri', npc='Dimitri (Capopalestra)',
      text='Dimitri sistema vecchi papiri davanti a una lavagna piena di statistiche: è appena rientrato dall’aver aiutato la polizia a calmare la rissa nella metro.'),
    *safari(42, 'Milano', 220, 'AB'),
    market(48),
    E(p=30, k='place', slug='negozio-vestiti', title='Negozio di vestiti · Moda & Meme', repeatable=True,
      text='Sono esposti pezzi unici creati su misura: il Libro di Chrollo per Melia, la Maglia della Lazio per Maggi e altri accessori a tema.'),
    E(p=30, k='vendor', slug='maglia-lazio', title='Moda & Meme · Maglia della Lazio', npc='Commesso di Moda & Meme', price=500, items={'maglia-lazio': 1},
      text='La Maglia della Lazio cucita su misura per Maggi. Costa 500 monete.', bought='Compri la Maglia della Lazio: i passanti milanesi smettono di prenderti in giro.'),
    E(p=30, k='vendor', slug='libro-chrollo', title='Moda & Meme · Libro di Chrollo', npc='Commesso di Moda & Meme', price=500, items={'libro-chrollo': 1},
      text='Il Libro di Chrollo rilegato a mano per Melia. Costa 500 monete.', bought='Compri il Libro di Chrollo: i passanti milanesi smettono di prenderti in giro.'),
    # 5 dicembre 2026 (decisione dell'utente): il passante ha una battuta per ciascun giocatore, su entrambi i pallini;
    # Maggi è il giocatore 1, Melia il giocatore 2.
    E(p=6, k='npc', slug='passante-maggi', title='Passante snob', npc='Passante milanese snob', repeatable=True, player=1,
      text='«Ma che fai, vai a giro nudo? Vatti a comprare qualcosa da mettere addosso!»'),
    E(p=14, k='npc', slug='passante-melia', title='Passante snob', npc='Passante milanese snob', repeatable=True, player=2,
      text='«Vai a giro con quegli stracci? Il mio cane è di gran lunga vestito meglio!»'),
    E(p=14, k='npc', slug='passante-maggi-14', title='Passante snob', npc='Passante milanese snob', repeatable=True, player=1,
      text='«Ma che fai, vai a giro nudo? Vatti a comprare qualcosa da mettere addosso!»'),
    E(p=6, k='npc', slug='passante-melia-6', title='Passante snob', npc='Passante milanese snob', repeatable=True, player=2,
      text='«Vai a giro con quegli stracci? Il mio cane è di gran lunga vestito meglio!»'),
    E(p=24, k='npc', slug='avviso-1', title='Passante preoccupato', npc='Passante preoccupato', repeatable=True,
      text='«Occhio a proseguire da quella parte: ci sono un paio di tipi poco di buono che fermano chiunque abbia l’aria da allenatore!»'),
    E(p=35, k='npc', slug='avviso-2', title='Passante preoccupato', npc='Passante preoccupato', repeatable=True,
      text='«Occhio a proseguire da quella parte: ci sono un paio di tipi poco di buono che fermano chiunque abbia l’aria da allenatore!»'),
    E(p=40, k='npc', slug='dimi-power-scaling', title='Fan del capopalestra', npc='Fan del capopalestra', repeatable=True,
      text='«Sai che il capopalestra sa tutto sul power scaling? Ti sa dire subito chi vincerà lo scontro!»'),
    E(p=46, k='npc', slug='dimi-professore', title='Ex studente', npc='Ex studente', repeatable=True,
      text='«Prima di diventare capopalestra era un professore all’università di mitologia, e i suoi test erano veramente impossibili!»'),
    flyer_npc(9, 'volantino-1', minigame=True), flyer_npc(53, 'volantino-2'),
    item(1, 'Superpozione', {'super-potion': 1}), item(16, 'Sacchettino', {'sacchettino': 1}),
    item(51, 'Superpozione', {'super-potion': 1}), item(56, 'Sacchettino', {'sacchettino': 1}),
]
NOTES['Milano'] = ['Salvatore «ruba il doppio dei soldi» se perdi: alla sconfitta toglie altre 200 monete.',
                   'Negozio di vestiti (30): Maglia della Lazio e Libro di Chrollo sono oggetti della borsa, 500 monete ciascuno (prezzo provvisorio). I passanti insultano ancora: il complimento resta al Master.',
                   'Le battute 6, 14, 40 e 46 sono distribuite sui pallini d’interazione della foto nell’ordine del documento.']

# PERCORSO 3: chiuso fino all'arresto del Team Towers sull'Etna (giornale di Pescara). 7 dicembre 2026 (sera): l'Alpinista racconta la
# storia del luogo (battuta mia, dal documento e dal giornale); Voider resta da definire.
R['Percorso_3'] = [
    E(p=2, k='npc', slug='alpinista', title='Vecchio alpinista', npc='Vecchio alpinista', repeatable=True,
      text=('Un vecchio alpinista si scalda le mani lungo il sentiero: «Lo sapete cosa successe quassù, tanto tempo fa? Un allenatore folle salì '
            'da Milano con un esercito di Arkamon per passare le Alpi e conquistare la Francia. Sulla vetta lo fermarono i leggendari, e uno di loro '
            'veniva dalle stelle: Voider. Da quando hanno riaperto i sentieri le bussole impazziscono e in cima c’è un bagliore viola… ve lo dico io: '
            'il guardiano venuto dalle stelle si è ridestato.»')),
]
NOTES['Percorso_3'] = ['Chiuso dalla mappa principale fino all’arresto del Team Towers sull’Etna (giornale di Pescara: «riaperto il Percorso 3»). La porta del leggendario si apre dopo la Via Vittoria (8 dicembre 2026).',
                       'Alpinista al pallino 2: battuta mia, ricavata dal documento e dal giornale. Voider al 18 della mappa leggendaria (8 dicembre 2026).']

# LUOGHI LEGGENDARI DEI PERCORSI 3 E 11 (8 dicembre 2026, richiesta dell'utente): dopo la Via Vittoria si aprono e i leggendari si
# catturano al livello 78 (8 dicembre 2026, notte, decisione dell'utente); una battaglia per giocatore.
# LEGA DI ROMA (8 dicembre 2026, notte): la mappa dell'arena. 9 dicembre 2026 (richiesta dell'utente): la Lega è una mappa
# normale. Dall'arena (pallino 2) si sale alle Sale della Lega (Lega_2), dove i Superquattro sono allenatori sui pallini.
R['Lega_Roma'] = [
    E(p=2, k='place', slug='arena', title='Centro dell’arena', repeatable=True,
      text=('Il centro dell’arena della Lega: le tribune ruggiscono. Da qui si sale alle Sale della Lega, dove i quattro Superquattro '
            'ti aspettano uno dopo l’altro.')),
]
NOTES['Lega_Roma'] = ['8 dicembre 2026: mappa dell’arena (Lega-1). 9 dicembre 2026: dal 2 si sale alle Sale della Lega (Lega_2).']

# SALE DELLA LEGA (9 dicembre 2026, richiesta dell'utente): una mappa normale. I Superquattro del Database si accoppiano per id
# (332–333, 334–335, …): il primo di ogni coppia è del giocatore 1 (pallini 1–4, lato sinistro), il secondo del giocatore 2
# (pallini 5–8, lato destro). Ognuno si sfida solo dopo aver battuto il precedente; chi batte i suoi quattro vince la Lega
# (src/engine/leagueVictory.ts). Il Rivale (340) è il Campione al pallino 10, in cima: facoltativo.
SUPERQUATTRO = {1: (332, 334, 336, 338), 2: (333, 335, 337, 339)}
def superquattro(player):
    entries = []
    for stage, tid in enumerate(SUPERQUATTRO[player]):
        punto = stage + 1 if player == 1 else stage + 5
        name = {332: 'Damiano', 333: 'FedeAsc', 334: 'Ceccio', 335: 'Paradox', 336: 'Anime e Topi', 337: 'Daniele',
                338: 'Massmediologo', 339: 'Giorgia Falci'}[tid]
        entries.append(E(p=punto, k='trainer', tid=tid, slug=f'superquattro-{player}-{stage + 1}', title=f'Superquattro · {name}',
                         npc=f'{name} (Superquattro)', player=player, req=[f'superquattro-{player}-{stage}'] if stage else [],
                         text=f'Superquattro {stage + 1} di 4. {name} ti aspetta al centro della sala: «Sei arrivato fin qui con otto medaglie. Vediamo quanto valgono.»'))
    return entries
R['Lega_2'] = [
    *superquattro(1), *superquattro(2),
    *[E(p=10, k='trainer', tid=340, slug=f'campione-{player}', title='Il Campione · Rivale', npc='Rivale (Campione)', player=player,
        req=[f'superquattro-{player}-4'],
        text=('Il Rivale ti aspetta nella sala del Campione: «Hai battuto i Superquattro… ma la Lega non è finita finché non batti me. '
              'Se te la senti, ovviamente.» (sfida facoltativa)'))
      for player in (1, 2)],
]
NOTES['Lega_2'] = ['9 dicembre 2026: Superquattro del giocatore 1 ai pallini 1–4 (Damiano, Ceccio, Anime e Topi, Massmediologo), del giocatore 2 ai 5–8 '
                   '(FedeAsc, Paradox, Daniele, Giorgia Falci), in sequenza. Campione facoltativo al 10. Battute dei Superquattro e del Rivale scritte da Claude.']

R['Leggendario_Percorso_3'] = [
    E(p=18, k='legendary', slug='voider', title='Voider, l’Alieno delle Stelle', species=110, level=78,
      text=('In cima al sentiero l’aria vibra e le bussole girano a vuoto. Fra le rocce si apre un bagliore viola: Voider, il guardiano '
            'venuto dalle stelle che secoli fa fermò il conquistatore diretto oltre le Alpi, ti osserva in silenzio.'),
      outcome='Il bagliore viola si spegne: la vetta torna silenziosa.'),
]
NOTES['Leggendario_Percorso_3'] = ['8 dicembre 2026: al 18 Voider (livello 78, catturabile), una battaglia per giocatore.']

R['Leggendario_Percorso_11'] = [
    E(p=18, k='legendary', slug='oniros', title='Oniros, l’entità onirica', species=109, level=78,
      text=('Il sentiero dimenticato sembra vuoto: solo cespugli e una nebbia che sa di sogno. In fondo, dove la nebbia è più fitta, qualcosa '
            'si desta: Oniros, l’entità che dorme finché i campioni non raggiungono la vetta.'),
      outcome='La nebbia si dirada: il sentiero torna quieto.'),
]
NOTES['Leggendario_Percorso_11'] = ['8 dicembre 2026: in fondo al sentiero (18, il pallino più lontano dall’ingresso) Oniros (livello 78, catturabile), una battaglia per giocatore.']

# PERCORSO 4
R['Percorso_4'] = [
    E(p=10, k='trainer', tid=223, slug='enrico', title='Enrico, studioso', npc='Enrico studioso',
      text='Enrico ti sfida.', outcome='«Asso, il capopalestra di Torino, ha 3 Arkamon.»'),
    E(p=4, k='trainer', tid=221, slug='erwin', title='Erwin Rudolf', npc='Erwin Rudolf',
      text='Fissa una scatola di legno appoggiata sull’erba: «Lo sai che Shrody non esce mai dalla sua scatola?»'),
    E(p=34, k='trainer', tid=222, slug='josef', title='Josef Alexander', npc='Josef Alexander',
      text='Fissa la stessa scatola dal lato opposto: «Lo sai che Shrody non entra mai completamente dentro la sua scatola?»'),
    E(p=43, k='trainer', tid=224, slug='amalia', title='Amalia, trekkinista', npc='Amalia trekkinista',
      text='Amalia ti sfida.', outcome='«Il Percorso 5 è momentaneamente bloccato.»'),
    wanderer(21, 'Zeccarossa',
      "«Caro, ma non lo sai che esistono diversi tipi di femminismi, e che dire \"le femministe\" in generale è intrinsecamente sbagliato? "
      "Di che femministe parli, caro? Di quelle della prima ondata, tra il 1800 e 1900, che combatterono per il diritto di voto? Scommetto che "
      "le chiami suffragette invece di suffragiste, e che non sai che nascondevano le asce nei mazzi di fiori e si lanciavano tra le ruote "
      "delle carrozze. Sai cosa avrebbe fatto alle vetrine di Foot Locker Emmeline Pankhurst? Non lo puoi neanche immaginare. O ce l'hai più "
      "con le femministe della seconda ondata, quelle della rivoluzione sessuale che bruciavano i reggiseni e ti davano un pugno se dicevi "
      "loro di depilarsi? Ammettilo che non ti piace il divorzio, ammettilo che Emma Bonino l'avresti mandata al gabbio. Oppure, la terza "
      "ondata, che ci ha donato il femminismo liberale, il femminismo della scelta... ah quello ti piace vero? Giusto il femminismo più "
      "borghese ti piace, guarda che caso! Però poi i Monologhi della Vagina non te li leggi, scommetto... ecco alcuni testi che ti consiglio "
      "per formarti sul tema, in modo tale che tu possa parlare con cognizione di causa: \"Il femminismo è per tutti\" di Bell Hooks, \"Dalla "
      "parte delle bambine\" di Elena Gianini Belotti, \"Sputiamo su Hegel\" di Carla Lonzi, \"Questioni di genere\" di Judith Butler, \"Donne, "
      "razza e classe\" di Angela Davis, \"Invisibili. Come il nostro mondo ignora le donne, dati alla mano\" di Carolina Criado Perez, \"Il "
      "punto zero della rivoluzione. Lavoro domestico, riproduzione e lotta femminista\" di Silvia Federici, \"Questione di genere. Il "
      "femminismo e la sovversione dell'identità\" di Judith Butler, \"Il mostruoso femminile. Il patriarcato e la paura delle donne\" di "
      "Jude Ellison…»"),
    *bushes([(14, 'A'), (25, 'B')]),
    item(12, 'Superpozione', {'super-potion': 1}), item(29, 'Sacchettino', {'sacchettino': 1}),
    item(33, 'Superpozione', {'super-potion': 1}), item(36, 'Profumo speciale', {'special-scent': 1}),
]
NOTES['Percorso_4'] = ['Enrico (ex «Giovy») al 10, Erwin al 4, Josef al 34, Amalia al 43: dalla foto.',
                       'Profumo al 36: segnato nella foto, assente nel documento; messo come oggetto a terra.']

# PERCORSO 6 (nel documento: pagina dopo il Percorso 4)
R['Percorso_6'] = [
    E(p=9, k='trainer', tid=225, slug='amedeo', title='Amedeo, vinellista', npc='Amedeo vinellista',
      text='Amedeo ti sfida.', outcome='«Asso usa solo Arkamon di tipo Terra.»'),
    E(p=4, k='trainer', tid=227, slug='pablo', title='Pablo, spazzino', npc='Pablo spazzino',
      text='Pablo ti sfida.', outcome='«Il primo Arkamon di Asso è Wormaren.»'),
    E(p=25, k='trainer', tid=226, slug='camilla', title='Camilla, escursionista', npc='Camilla escursionista',
      text='Camilla ti sfida.', outcome='«Il primo Arkamon di Asso ha una mossa di tipo Fuoco.»'),
    E(p=32, k='trainer', tid=228, slug='danilo', title='Danilo, culturista', npc='Danilo culturista',
      text=('Stringe il guinzaglio furibondo: «Non ci crederai mai: passeggiando con il mio cane mi sono imbattuto in una persona molto strana '
            'che gli voleva tirare i calci… deve stare attento che stavolta i calci glieli tiro io!»')),
    *bushes([(20, 'A'), (15, 'B')]),
    item(18, 'Profumo speciale', {'special-scent': 1}), item(13, 'Superpozione', {'super-potion': 1}),
    item(34, 'Sacchettino', {'sacchettino': 1}), item(37, 'Superpozione', {'super-potion': 1}),
]

# TORINO
R['Torino'] = [
    # 7 dicembre 2026 (richiesta dell'utente): la visita vale per entrambi non appena uno dei due la fa.
    E(p=49, k='npc', slug='casa-asso', title='Casa di Asso', npc='Asso (Capopalestra)', scope='shared',
      text=('Asso è nel panico davanti al garage vuoto: «Maledizione, me le hanno portate via tutte e due! Sto cercando un ragazzo con i capelli '
            'lunghi e il pizzetto e un suo complice pelato con la barba lunga! Se li trovate e mi aiutate a fermarli, vi aspetto subito in palestra!»')),
    edicola(24, ('TORINO — Furto nella proprietà del capopalestra Asso. Nella notte i famigerati criminali Eddy e Paz avrebbero fatto irruzione '
                 'nella proprietà del capopalestra, portando via due dei veicoli più costosi. Il furto è stato scoperto solo al mattino, quando il '
                 'proprietario ha trovato il box vuoto. Alcuni testimoni avrebbero visto Eddy e Paz aggirarsi tra il mercato della città poche ore '
                 'prima del colpo.')),
    E(p=26, k='npc', slug='avviso-quartiere', title='Passante', npc='Passante', repeatable=True,
      text='«A nord-ovest della città c’è il quartiere malfamato: lì puoi trovare di tutto, soprattutto guai. Ti consiglio di andarci insieme a qualcuno!»'),
    E(p=31, k='npc', slug='vedetta', title='Vedetta losca', npc='Vedetta losca', repeatable=True,
      text='«Dove stai andando? Qui da solo non ci entri, gira i tacchi!» (si entra nel quartiere solo in coppia)'),
    E(p=36, k='trainer', tid=229, slug='michela', title='Michela', npc='Michela',
      text='Michela ti sfida.', outcome='«L’Arkamon più forte di Asso è Boomrock.»'),
    E(p=42, k='trainer', tid=230, slug='martina', title='Martina', npc='Martina',
      text='Martina ti sfida.', outcome='«L’Arkamon più forte di Eddy è Frostpaw.»'),
    E(p=38, k='trainer', tid=231, slug='eddy', title='Eddy al Mercato Nero', npc='Tabernacolo (Eddy)', scope='shared', req=['casa-asso'], with_other=True,
      text=('Le due auto di lusso sono nascoste sotto dei teloni. Eddy si passa una mano sul pizzetto: «Relax, Paz. Sono solo due turisti che hanno '
            'sbagliato vicolo. Ehi, voi due: queste bellezze sono “merce d’importazione”. Girate i tacchi prima che vi rovini la giornata.»')),
    E(p=38, k='trainer', tid=232, slug='paz', title='Paz al Mercato Nero', npc='Bradipop (Paz)', scope='shared', req=['casa-asso'], with_other=True,
      text='«Te l’avevo detto, Eddy, che nascondere qui le auto non sarebbe servito a niente! Dai, sbrighiamoci a sistemarli prima che quel capopalestra fissato coi motori capisca dove siamo!»'),
    E(p=38, k='npc', slug='arrivo-asso', title='Arriva Asso', npc='Asso (Capopalestra)', scope='shared', req=['eddy', 'paz'],
      text=('Asso arriva di corsa: aveva letto l’edizione del mattino. Recupera le sue due macchine, consegna Eddy e Paz alle guardie che li '
            'portano al carcere, vi ringrazia di cuore e corre ad aprire la palestra.')),
    E(p=20, k='gym', tid=233, slug='palestra', title='Palestra di Torino · Asso', npc='Asso (Capopalestra)', req=['arrivo-asso'],
      text='La palestra riapre: Asso ti sfida con 3 Arkamon di tipo Terra.',
      locked='Le porte sono sbarrate: il capopalestra è assente per un’emergenza personale.'),
    *safari(22, 'Torino', 233, 'AB'),
    market(45),
    *bike_shop(10, 'Torino'),
    flyer_npc(12, 'volantino-1'), flyer_npc(17, 'volantino-2'),
    E(p=16, k='place', slug='museo', title='Museo Egizio', repeatable=True,
      text='All’interno sono esposti spettacolari fossili di antichi Arkamon provenienti dall’Egitto.'),
    E(p=29, k='hold', slug='carcere', title='Carcere', turns=1,
      text='Ti avvicini per curiosità e resti bloccato dai controlli di sicurezza all’ingresso.'),
    item(8, 'Mega Sacchettino', {'mega-sacchettino': 1}), item(23, 'Mega Sacchettino', {'mega-sacchettino': 1}),
    item(41, 'Cura totale', {'full-heal': 1}), item(51, 'Boost velocità', {'boost-speed': 1}),
]
NOTES['Torino'] = ['Mercato Nero (38): Eddy e Paz si sfidano solo quando entrambi i giocatori sono sul pallino.',
                   'Eddy e Paz e l’arrivo di Asso sono una volta per la partita (uno per giocatore); la palestra si apre dopo l’arrivo di Asso.',
                   'Pallino 48 della foto: nessuna battuta nel documento.',
                   'Gli oggetti 8, 23, 41, 51 vengono dalla schedatura precedente (il documento non li ripete).']

# PERCORSO 5
R['Percorso_5'] = [
    wanderer(27, 'Six', 'Six barcolla verso di te con un boccale di birra in mano, borbotta qualcosa di incomprensibile, singhiozza e riprende il suo zig-zag.'),
    E(p=10, k='trainer', tid=234, slug='mauro', title='Mauro il Tirchio', npc='Mauro il Tirchio', coins={'win': -200, 'loss': 0},
      text='Mauro ti indica come attraversare il ponte e ti sfida.',
      outcome='Se lo batti si tocca le tasche: «Ottima lotta! Purtroppo oggi ho solo carte di credito bloccate, niente contanti… ciao!»'),
    E(p=14, k='trainer', tid=235, slug='sofia', title='Sofia la Tirchia', npc='Sofia la Tirchia', coins={'win': -200, 'loss': 0},
      text='«Attraverso quel ponte si possono visitare tantissime città diverse!»',
      outcome='«…Come? La ricompensa per la lotta? Mi dispiace, ho investito tutto in criptovalute Arkamon, sono al verde!»'),
    E(p=21, k='trainer', tid=238, slug='leonardo', title='Leonardo, inventore', npc='Leonardo Inventore',
      text='Leonardo ti sfida.', outcome='«Sara, la capopalestra di Grosseto, usa solo Arkamon di tipo Fuoco.»'),
    E(p=29, k='trainer', tid=236, slug='dante', title='Dante, scrittore', npc='Dante Scrittore',
      text='Dante ti sfida.', outcome='«Sara ha 4 Arkamon.»'),
    E(p=35, k='trainer', tid=237, slug='beatrice', title='Beatrice, musa', npc='Beatrice Musa',
      text='Beatrice ti sfida.', outcome='«Il primo Arkamon di Sara è Cinderon.»'),
    E(p=43, k='trainer', tid=239, slug='massimiliano', title='Massimiliano, esperto ippico', npc='Massimiliano Esperto Ippico',
      text='Massimiliano ti sfida.', outcome='«L’Arkamon più forte di Sara è Goliash.»'),
    *bushes([(6, 'A'), (25, 'B'), (39, 'C'), (30, 'D')]),
    item(23, 'Profumo speciale', {'special-scent': 1}), item(23, 'Superpozione', {'super-potion': 1}), item(13, 'Cura totale', {'full-heal': 1}),
    item(32, 'Boost velocità', {'boost-speed': 1}), item(8, 'Antiparalisi', {'paralysis-heal': 1}),
    item(41, 'Antidoto', {'antidote': 1}),
]
NOTES['Percorso_5'] = ['Il documento mette al 23 sia un Profumo sia una Superpozione: dal 7 dicembre 2026 ci sono entrambi. Il 51 non esiste sulla mappa (44 pallini): quella Superpozione non è inserita.',
                       'Gli oggetti agli 8 e 41 sono anche uscite (verso Grosseto e il Percorso 4): inseriti comunque.',
                       'Mauro e Sofia «non danno soldi se sconfitti»: la vittoria non paga le 200 monete.',
                       'Six al 27: nessuna battuta nel documento; la battuta dell’ubriacone è mia (4 dicembre 2026).']

# GROSSETO
R['Grosseto'] = [
    item(6, 'Iperpozione', {'hyper-potion': 1}), item(22, 'Mega Sacchettino', {'mega-sacchettino': 1}),
    item(31, 'Iperpozione', {'hyper-potion': 1}), item(48, 'Mega Sacchettino', {'mega-sacchettino': 1}),
    market(55),
    flyer_npc(78, 'volantino-1'), flyer_npc(87, 'volantino-2'),
    E(p=62, k='trainer', tid=240, slug='matteo-politico', title='Matteo, politico', npc='Matteo Politico', coins={'win': -80, 'loss': 0},
      text='Ti sfida con fare istituzionale.',
      outcome='Sconfitto, sorride sornione e tira fuori un modulo fiscale: «Bella vittoria, davvero una svolta buona! Però mi dispiace dirtelo: te sei troppo vecchio per il bonus degli 80 euro!»'),
    E(p=44, k='trainer', tid=241, slug='margherita', title='Margherita, astrofisica', npc='Margherita Astrofisica',
      text='Margherita ti sfida.',
      outcome='«Ah, ma sei proprio forte! Con una squadra così potresti affrontare la capopalestra di Grosseto… anche se l’ultima volta ha perso solo perché è stata scammata!»'),
    E(p=33, k='npc', slug='segreto-percorso-15', title='Ricercatore nervoso', npc='Ricercatore', repeatable=True,
      text=('Si guarda intorno e abbassa la voce: «Ehi, te lo dico in gran segreto: una forma di vita aliena si è introdotta nell’orbita terrestre ed '
            'è precipitata proprio sul Percorso 15! Le autorità hanno chiuso tutti gli accessi alla zona… mi raccomando, non spargere la notizia!»')),
    E(p=82, k='npc', slug='vigno', title='Vigno', npc='Vigno', repeatable=True,
      text=('«Ma ancora vi chiedete chi siano quei sei scappati di casa che girano per i percorsi? Fanno parte di gruppetti diversi nati per '
            'motivi assurdi, non hanno nessun grande piano segreto… in fin dei conti danno solo fastidio alla gente!»')),
    edicola(18, ('Un sommergibile non identificato sarebbe stato avvistato nelle vicinanze del Percorso 8, mentre si avvicinava alla zona del '
                 'Mulinello. L’episodio ha suscitato curiosità e interrogativi sull’identità del mezzo e sulle sue intenzioni; al momento non ci '
                 'sono informazioni ufficiali. Si attendono gli esiti delle indagini. Seguiranno aggiornamenti.')),
    E(p=71, k='gym', tid=242, slug='palestra', title='Palestra di Grosseto · Sara', npc='Sara (Capopalestra)',
      text='La capopalestra, ancora furiosa per essere stata «scammata» nell’ultima lotta, ti accoglie con grinta.'),
    *safari(42, 'Grosseto', 242, 'AB'),
]
NOTES['Grosseto'] = ['Matteo il politico «toglie 80 monete dalla vincita»: la vittoria paga 120 monete invece di 200.',
                     'Stazione: nessun pallino indicato.']

# CIVITAVECCHIA
R['Civitavecchia'] = [
    E(p=5, k='place', slug='blocco-roma', title='Cantiere della pista ciclabile', repeatable=True,
      text=('La strada per Roma è completamente bloccata: il sindaco di Civitavecchia, Il Trono del Muori, ha avviato un gigantesco progetto '
            'per sostituire la strada fra Civitavecchia e Roma con un’enorme pista ciclabile.')),
    E(p=13, k='npc', slug='passante', title='Passante', npc='Passante', repeatable=True,
      text='«Da quello che so io, il progetto della pista ciclabile è in parte un’idea del sindaco e in parte è stato reso possibile da un enorme finanziamento della Mondamuori!»'),
    item(19, 'Cura totale', {'full-heal': 1}), item(26, 'Cura totale', {'full-heal': 1}),
    E(p=24, k='place', slug='mondamuori', title='Mondamuori', repeatable=True,
      text='La celebre libreria e casa editrice locale, piena zeppa dei Libri del Muori.'),
    *bike_shop(29, 'Civitavecchia'),
    E(p=21, k='riddle', slug='redkorg', title='Altare sigillato · Redkorg', npc='Poky (guardiano di Redkorg)', scope='shared',
      locked='L’altare di pietra rossa è spento e inaccessibile.',
      text=('«Io sono Poky, il guardiano designato di Redkorg, il Segugio Scarlatto. Redkorg è uno dei tre pezzi di Triniton: il suo scopo resterà '
            'incompiuto finché non avrete risvegliato anche Gildbird a Piacenza con Giovi e Bluewing a Reggio Calabria con Fabio. Superate le sue tre prove:\n'
            '1. Letta da sinistra a destra sono la celebre città verso cui portano tutte le strade, anche quando sono bloccate; letta al contrario, in '
            'latino, divento la forza che lega un guardiano fedele al proprio compagno. Quale parola sono?\n'
            '2. Quattro statue (Fuoco, Terra, Acqua, Vento) in fila dalla posizione 1 alla 4. La Terra è esattamente al centro tra il Fuoco e l’Acqua '
            '(tutti e tre vicini); il Vento è immediatamente a sinistra dell’Acqua; il Fuoco è a una delle due estremità. In che ordine sono?\n'
            '3. Se mi nutri con legno e carta cresco e ruggisco come una belva scarlatta; ma se mi offri da bere, svanisco all’istante in un sospiro bianco. Cosa sono?»'),
      outcome='«Impressionante. La pietra si è frantumata e Redkorg è libero: corre lungo le correnti sotterranee verso il luogo dell’unione finale…»',
      solutions='ROMA (AMOR) · Vento, Acqua, Terra, Fuoco · il Fuoco'),
    E(p=13, k='duel', slug='fontana', title='Comizio alla Fontana · Bici contro Monopattino', npc='Il Trono del Muori (sindaco)', scope='shared',
      rewards={'challenger': {'bicycle': 1}, 'opponent': {'scooter': 1}},
      text=('Il sindaco Il Trono del Muori arringa la folla: «Con la nostra Pista Ciclabile fino a Roma cambieremo il volto di questa nazione!» Dalla piazza: '
            '«E perché non ai monopattini?!» Scoppia il dibattito e il sindaco decreta: «Serve una dimostrazione! Un rappresentante per fazione!» Tutti fanno '
            'un passo indietro e restate soli al centro della piazza. Chi lancia la sfida rappresenta la Bicicletta, l’altro il Monopattino.'),
      outcome='Il sindaco consegna i mezzi: a ciascuno quello della propria fazione, comunque sia finita.'),
    # 7 dicembre 2026 (richiesta dell'utente): il biglietto si compra una volta e vale per sempre.
    E(p=6, k='travel', slug='traghetto', title='Biglietteria del traghetto', price=500, to=('Percorso_7', 23), ticket='biglietto-traghetto',
      text='Traghetto per la Sardegna: il biglietto costa 500 monete e vale per sempre. Sbarchi sul Percorso 7, verso Cagliari.'),
]
NOTES['Civitavecchia'] = ['Prezzo del traghetto «a scelta del Master»: provvisorio 500 monete.',
                          'Comizio alla Fontana (13, pallino scelto da me: spostalo dall’Admin se serve): sfida 1 contro 1, una volta per la partita, con entrambi i giocatori sul pallino. Chi sfida prende la Bicicletta, l’altro il Monopattino (ognuno il mezzo della propria fazione, come nel documento). Il rimborso al negozio 29 per chi aveva già il mezzo resta al Master.',
                          'Trono e Veronica (allenatori PvP del Database a Civitavecchia) non compaiono nel documento: non inseriti.']

# PERCORSO 7
R['Percorso_7'] = [
    *bushes([(39, 'A'), (42, 'B'), (21, 'C'), (12, 'D')]),
    item(16, 'Superpozione', {'super-potion': 1}), item(29, 'Mega Sacchettino', {'mega-sacchettino': 1}),
    vendor(32),
    E(p=3, k='trainer', tid=245, slug='sisinnio', title='Marinaio Sisinnio', npc='Marinaio Sisinnio',
      text='Sisinnio ti sfida.', outcome='«Il capopalestra di Cagliari usa solo Arkamon di tipo Acqua.»'),
    E(p=10, k='trainer', tid=246, slug='antonio', title='Pastore Antonio', npc='Pastore Antonio',
      text='Antonio ti sfida.', outcome='«Il capopalestra di Cagliari ha 5 Arkamon.»'),
    E(p=19, k='trainer', tid=247, slug='minca', title='Studiosa Minca', npc='Studiosa Minca (Minga nel documento)',
      text='Minca ti sfida.', outcome='«Il primo Arkamon del capopalestra di Cagliari è un Wailoom.»'),
    E(p=34, k='trainer', tid=248, slug='pasquale', title='Montanaro Pasquale', npc='Montanaro Pasquale',
      text='Pasquale ti sfida.', outcome='«L’Arkamon più forte del capopalestra di Cagliari è Frostpaw.»'),
]
NOTES['Percorso_7'] = ['Profumo «acquistabile» al 32: venditore a 300 monete (provvisorio).']

# CAGLIARI
R['Cagliari'] = [
    item(1, 'Ultra Sacchettino', {'ultra-sacchettino': 1}), item(35, 'Boost danno', {'boost-damage': 1}),
    item(41, 'Ultra Sacchettino', {'ultra-sacchettino': 1}),
    market(32),
    flyer_npc(3, 'volantino-1'), flyer_npc(39, 'volantino-2'),
    E(p=14, k='trainer', tid=249, slug='maddalena', title='Volontaria Maddalena', npc='Volontaria Maddalena',
      text='«Nel tempo libero il capopalestra si dedica a creare attività e iniziative per tutta la comunità!»'),
    E(p=30, k='trainer', tid=250, slug='gavino', title='Programmatore Gavino', npc='Programmatore Gavino',
      text='«Lo vedi tutto questo? Si dice che l’abbia progettato e costruito proprio il capopalestra di questa città!»'),
    E(p=20, k='gym', tid=253, slug='palestra', title='Palestra di Cagliari · Andrea', npc='Andrea (Capopalestra)',
      text='Il capopalestra, un vero pilastro della comunità, ti sfida con la sua squadra di tipo Acqua.'),
    *safari(38, 'Cagliari', 253, 'ABCD'),
    E(p=23, k='trainer', tid=251, slug='ettore', title='Ettore', npc='Ettore', scope='shared', req_gyms=[253],
      text=('Due loschi figuri in divisa scura litigano vicino al porto. Ettore: «Te l’avevo detto io di non entrare vicino al Mulinello! Adesso non '
            'ti ricordi nemmeno dove abbiamo attraccato il sommergibile!» Si accorgono che hai sentito tutto e ti sfidano per tapparti la bocca.'),
      outcome='Sconfitto, Ettore scappa verso il porto.'),
    E(p=11, k='trainer', tid=252, slug='marco-cugia', title='Marco Cugia', npc='Marco Cugia', scope='shared', req_gyms=[253],
      text='«Ma stavi guidando tu! E poi con quelle correnti del Mulinello era impossibile fare manovra! Aspetta… ma quelli lì dietro non ci stanno ascoltando?!»',
      outcome='Sconfitto, Marco Cugia scappa verso il porto giurando di sparire prima che arrivino le guardie.'),
]
NOTES['Cagliari'] = ['Ettore e Marco Cugia: una battaglia ciascuno, una volta per la partita, dopo la palestra.']

# PERCORSO 8
R['Percorso_8'] = [
    *[E(**{**b, 'req': ['@risveglio']}) for b in bushes([(29, 'A'), (47, 'B')])],
    # 7 dicembre 2026 (richiesta dell'utente): il Drago del Mulinello, per il giocatore 1, dopo il risveglio. Si sconfigge, non si cattura.
    E(p=16, k='dragon', slug='drago-mulinello', title='Ao-shin, il Drago del Mulinello', scope='shared', player=1, req=['@risveglio'],
      species=107, level=55,
      text=('Il teletrasporto ti lascia su uno scoglio sul bordo del gorgo. Le acque si alzano di colpo e dal centro del Mulinello emerge Ao-shin, '
            'il Drago degli abissi: è la sagoma che si intravedeva sotto le onde dal traghetto. Il risveglio forzato lo ha reso furioso.'),
      outcome=('Ao-shin si placa. Riconosce che non vuoi usarlo né per la vanagloria di Luca né per gli affari di Matteo, abbassa la testa e '
               'parla con una voce che sembra il mare: «Risponderemo alla vostra chiamata nel momento del vostro massimo bisogno.» Poi si '
               'immerge nel gorgo. Sulla piattaforma il teletrasporto verso l’Etna si riattiva.')),
    E(p=16, k='travel', slug='ritorno-etna', title='Teletrasporto verso l’Etna', scope='shared', player=1, req=['drago-mulinello'], price=0,
      to=('Nascondiglio_Team_Towers', 1), text='Il teletrasporto si è riattivato: riporta all’uscita dell’Etna.'),
]
NOTES['Percorso_8'] = ['Cespugli 29 e 47 solo dopo gli eventi dell’Etna.',
                       '7 dicembre 2026: al 16 il Drago del Mulinello (Ao-shin, livello 55, senza cattura) per il giocatore 1, poi il teletrasporto verso l’Etna.']

# LUOGO LEGGENDARIO DEL PERCORSO 12 (Vesuvio)
R['Leggendario_Percorso_12'] = [
    # 7 dicembre 2026 (richiesta dell'utente): il Drago del Vesuvio, per il giocatore 2, dopo il risveglio. Si sconfigge, non si cattura.
    E(p=20, k='dragon', slug='drago-vesuvio', title='Aka-shin, il Drago del Vesuvio', scope='shared', player=2, req=['@risveglio'],
      species=108, level=55,
      text=('Il teletrasporto ti lascia su una colonna di basalto sopra il mare di lava. Dal centro del vortice di fuoco si solleva Aka-shin, il '
            'Drago della brace sotto il Vesuvio: le scaglie rosse brillano come tizzoni. Il risveglio forzato lo ha reso furioso.'),
      outcome=('Aka-shin si placa. Riconosce che non vuoi usarlo né per la vanagloria di Luca né per gli affari di Matteo, piega il collo e '
               'parla con una voce di brace: «Risponderemo alla vostra chiamata nel momento del vostro massimo bisogno.» Poi torna a dormire '
               'nella lava. Sulla colonna il teletrasporto verso l’Etna si riattiva.')),
    E(p=20, k='travel', slug='ritorno-etna', title='Teletrasporto verso l’Etna', scope='shared', player=2, req=['drago-vesuvio'], price=0,
      to=('Nascondiglio_Team_Towers', 1), text='Il teletrasporto si è riattivato: riporta all’uscita dell’Etna.'),
]
NOTES['Leggendario_Percorso_12'] = ['7 dicembre 2026: al 20 il Drago del Vesuvio (Aka-shin, livello 55, senza cattura) per il giocatore 2, poi il teletrasporto verso l’Etna.']

# PALERMO
R['Palermo'] = [
    item(11, 'Iperpozione', {'hyper-potion': 1}), item(16, 'Iperpozione', {'hyper-potion': 1}),
    item(27, 'Boost danno', {'boost-damage': 1}), item(46, 'Cura totale', {'full-heal': 1}),
    market(41),
    *bike_shop(53, 'Palermo'),
    flyer_npc(9, 'volantino-1'), flyer_npc(36, 'volantino-2'),
    edicola(14, ('Recentemente sono stati avvistati movimenti sospetti lungo il Percorso 9, nella zona circostante l’Etna. Non è chiaro se siano '
                 'collegati a persone, veicoli o altre attività presenti nell’area; la situazione rimane da chiarire. Le autorità attendono '
                 'ulteriori elementi. Seguiranno aggiornamenti.')),
    E(p=19, k='trainer', tid=254, slug='carmine', title='Carmine', npc='Carmine',
      text=('«Vuoi sfidare la palestra? Sappi che il capopalestra è un grande esperto della Divina Commedia! Tra l’altro, a guardarlo bene… '
            'assomiglia davvero tantissimo a un altro capopalestra originario dell’Est Europa!»')),
    E(p=25, k='trainer', tid=255, slug='mhanz', title='Mhanz', npc='Mhanz',
      text=('Un osservatore attentissimo che tiene traccia della competizione: tira fuori un taccuino e fa il recap di Melia e Maggi '
            '(medaglie, Arkamon catturati, volantini consegnati, sfide vinte).')),
    E(p=25, k='recap', slug='recap', title='Mhanz · il Gran Recap', npc='Mhanz',
      text='Mhanz sfoglia il taccuino e fa il punto della gara fra i due giocatori.'),
    E(p=48, k='trainer', tid=256, slug='edo', title='Edo', npc='Edo',
      text='«Ehi, Melia! Ho sentito parlare dei tuoi progressi… ma per affrontare la Lega non basta la fortuna. Vediamo se hai davvero i requisiti per reggere il passo dei migliori!» (sfida consigliata a Melia)'),
    E(p=52, k='trainer', tid=257, slug='luchino', title='Luchino', npc='Luchino',
      text='«Ah, eccoti qui! Il mio amico mi aveva descritto esattamente che avrei incontrato uno come te: basso e grosso! E ti avviso: ti batterei anche in un torneo su One Piece!» (sfida consigliata a Maggi)'),
    E(p=32, k='gym', tid=258, slug='palestra', title='Palestra di Palermo · Vik', npc='Vik (Capopalestra)',
      text='«Nel mezzo del cammin di nostra lotta… “Lasciate ogne speranza, voi ch’intrate”… ma no, scherzo! Vediamo se i vostri Arkamon sono degni di attraversare questo girone!»'),
    *safari(1, 'Palermo', 258, 'ABCD'),
]
NOTES['Palermo'] = ['Mhanz: battaglia del Database al 25, più il «Gran Recap» sullo stesso pallino (riepilogo automatico di medaglie, allenatori, Arkamon, volantini e monete dei due giocatori, ripetibile).',
                    'Edo è il rivale del Database (lo slot 1 è lo starter scartato).']

# PERCORSO 9
R['Percorso_9'] = [
    *bushes([(122, 'A'), (105, 'B'), (50, 'C'), (25, 'D')]),
    item(30, 'Ultra Sacchettino', {'ultra-sacchettino': 1}), item(67, 'Ultra Sacchettino', {'ultra-sacchettino': 1}),
    item(78, 'Cura totale', {'full-heal': 1}), item(85, 'Boost velocità', {'boost-speed': 1}),
    vendor(114),
    E(p=82, k='trainer', tid=259, slug='dario', title='Escursionista Dario', npc='Escursionista Dario',
      text='Dario ti sfida.', outcome='«La prossima sfida ufficiale sarà a Foggia, non a Reggio.»'),
    E(p=100, k='trainer', tid=260, slug='giulia', title='Geologa Giulia', npc='Geologa Giulia',
      text='«Da qualche settimana dei loschi figuri si aggirano nelle zone dell’Etna.»'),
    E(p=90, k='trainer', tid=261, slug='rocco', title='Camionista Rocco', npc='Camionista Rocco',
      text='«Hai mai provato la funivia che collega la Sicilia e la Calabria?»'),
    E(p=20, k='trainer', tid=262, slug='chiara', title='Fotografa Chiara', npc='Fotografa Chiara',
      text='«Si dice che l’ideatore della funivia sullo stretto, il grande ingegner Marcone, sia impegnato in un nuovo progetto per ridurre il traffico cittadino.»'),
    E(p=72, k='trainer', tid=263, slug='saverio', title='Allenatore Saverio', npc='Allenatore Saverio',
      text='«Se vai a Reggio Calabria fai attenzione: in città gira voce che ci sia un blocco totale e che anche l’uscita verso la funivia sia controllata!»'),
    E(p=58, k='trainer', tid=264, slug='peppino', title='Anziano Peppino', npc='Anziano Peppino',
      text='«Le vecchie leggende dicono che nelle viscere dell’Etna dormano forze antichissime… chi le disturba finisce per far tremare tutta l’Italia.»'),
    E(p=45, k='npc', slug='posto-di-blocco', title='Posto di blocco verso l’Etna', npc='Uomo in divisa da forestale (Team Towers)', repeatable=True,
      text='«Alt! Questa strada verso l’Etna è inaccessibile per forte attività vulcanica! È tutto chiuso per la vostra sicurezza, sparite e andate via!»'),
]
NOTES['Percorso_9'] = ['Retino/Profumo al 114: venditore di Profumo speciale a 300 monete (provvisorio).',
                       'Il passaggio verso il Nascondiglio si apre col colloquio con Beniamino a Reggio Calabria (divise del Team Towers).']

# REGGIO CALABRIA
R['ReggioCalabria'] = [
    item(1, 'Iperpozione', {'hyper-potion': 1}), item(7, 'Boost velocità', {'boost-speed': 1}), item(47, 'Iperpozione', {'hyper-potion': 1}),
    market(13),
    flyer_npc(44, 'volantino-1'), flyer_npc(8, 'volantino-2'),
    E(p=36, k='place', slug='funivia', title='Biglietteria della funivia', repeatable=True,
      text='Al momento i controlli sono bloccati e le cabine sono ferme.'),
    E(p=31, k='event', slug='terremoto', title='Terremoto in diretta TV', npc='Beniamino (sindaco)',
      text=('Una forte scossa fa tremare la città. Su tutti gli schermi appare il sindaco Beniamino: «Cittadini, non preoccupatevi! È soltanto un '
            'normale assestamento geologico. L’Etna in questi giorni è in fase di attività vulcanica importante, queste scosse sono del tutto '
            'normali. Restate in città per la vostra sicurezza!» Dietro le sue spalle, come scorta, si riconoscono Marco Cugia ed Ettore!')),
    edicola(42, ('EDIZIONE STRAORDINARIA: RAPITO IL CAPOPALESTRA DI GROSSETO. Il capopalestra di Grosseto sarebbe stato rapito in circostanze '
                 'ancora da chiarire. Alcuni residenti dichiarano di aver sentito rumori di elicotteri durante la notte. Vertice d’emergenza a '
                 'Roma: tutti i capipalestra della nazione sarebbero stati convocati per coordinare le prossime iniziative.')),
    E(p=10, k='trainer', tid=265, slug='ettore', title='Ettore, guardia del corpo', npc='Ettore', scope='shared',
      text='«Ancora voi due impiccioni?! Prima ci rovinate il lavoro a Cagliari e adesso ci seguite fino a Reggio?!»'),
    E(p=10, k='trainer', tid=266, slug='marco-cugia', title='Marco Cugia, guardia del corpo', npc='Marco Cugia', scope='shared',
      text='«Stavolta non c’è nessun Mulinello a distrarci! Vi sistemiamo una volta per tutte!»'),
    E(p=31, k='npc', slug='beniamino', title='Il sindaco Beniamino', npc='Beniamino (sindaco)', scope='shared', req=['ettore', 'marco-cugia'],
      text='Sconfitte le due guardie del corpo, mettete alle strette il sindaco nel palazzo comunale.',
      outcome=('«Basta, mi arrendo! È il Team Towers che c’è dietro tutto! Io non conosco il loro piano — e non lo sanno nemmeno Ettore e Marco — '
               'ma mi hanno ordinato di sigillare Reggio Calabria. Gli unici autorizzati a entrare nel Quartier Generale nascosto dentro l’Etna sono '
               'i membri del Team Towers con la divisa ufficiale!» Prendete le divise di Ettore e Marco Cugia, vi travestite e tornate di corsa al '
               'posto di blocco sul Percorso 9.')),
    E(p=26, k='riddle', slug='bluewing', title='Osservatorio sullo Stretto · Bluewing', npc='Fabio (guardiano di Bluewing)', scope='shared',
      locked='Un antico osservatorio affacciato sullo Stretto, ancora dormiente.',
      text=('«Benvenuti sullo Stretto. Il boato dei Draghi sull’Etna ha risvegliato ciò che custodisco: sono Fabio, il guardiano di Bluewing, il '
            'terzo frammento di Triniton. Bluewing è leggero come l’aria e sfuggente come l’acqua: risolvete questi tre indovinelli.\n'
            '1. Con le mie quattro lettere formo la distesa azzurra che bagna questa terra; se mescoli le lettere divento il metallo lucente di molti '
            'fili, oppure il comando che dai a chi guida una barca con i remi. Che parola sono?\n'
            '2. Due navi partono nello stesso istante dalle sponde opposte dello Stretto: l’Azzurra da Reggio verso la Sicilia a 30 km/h, la Dorata '
            'dalla Sicilia verso Reggio a 60 km/h. Quando si incrociano, quale delle due è più vicina a Reggio Calabria?\n'
            '3. Non ho bocca né polmoni, eppure parlo tutte le lingue di chi grida verso le scogliere; vivo finché ascolti la tua voce tornare '
            'indietro, e muoio quando torna il silenzio. Cosa sono?»'),
      outcome='«Magnifico! Ora tutti i sigilli sono caduti! Bluewing solca il cielo per raggiungere gli altri due. Tornate dal vostro Professore a Pordenone: molto presto assisterete al ritorno di Triniton!»',
      solutions='MARE (RAME, REMA) · alla stessa distanza · l’Eco'),
]
NOTES['ReggioCalabria'] = ['Le uscite 22 e 20 «sbarrate»: si chiude il 22 fino al colloquio con Beniamino; il 20 è il pallino d’ingresso della mappa e non si può chiudere.',
                           'Le entrate 40 e 38 che si chiudono alle spalle non sono state bloccate: si resterebbe chiusi dentro la città.',
                           'Ettore e Marco Cugia: una battaglia ciascuno, una volta per la partita.']

# NASCONDIGLIO (Etna)
R['Nascondiglio_Team_Towers'] = [
    E(p=64, k='place', slug='terminale', title='Terminale e appunti del Team Towers',
      text=('«OPERAZIONE SCACCO MATTO — Fase finale: le trivelle energetiche nell’Etna stanno risvegliando i due Draghi Leggendari. Il sistema di lotta '
            'attuale, basato sulla velocità e sulla forza bruta istantanea, verrà abolito sotto la pressione del nostro potere. Con il Nuovo Codice '
            'Tattico ogni scontro durerà turni e turni di pura strategia!»'),
      outcome=('Sotto la tastiera c’è un foglio contabile firmato da Matteo: «Appunto riservato — Magazzino 4: stampate 500.000 copie del gioco di '
               'strategia TOWERS. Appena la Lega sarà costretta ad adottare il nuovo regolamento, nessun allenatore ci capirà nulla… e saranno tutti '
               'obbligati a comprare i miei giochi. Luca continua a credere che lo stiamo facendo per “l’onore della strategia”. Perfetto.»')),
    E(p=28, k='place', slug='stele', title='Stele della leggenda dei Draghi', repeatable=True,
      text=('«Prima che gli uomini trasformassero le lotte in gare di velocità, due Draghi senzienti vegliavano sull’equilibrio della terra: l’uno '
            'signore del Mulinello, l’altro signore del Vesuvio. Chi sfida o governa queste terre deve farlo con pazienza e rispetto. Ma un’antica '
            'legge avverte: se i due Draghi venissero spinti a combattere l’uno contro l’altro, nessuna strategia potrebbe fermare il disastro.»')),
    E(p=17, k='trainer', tid=267, slug='ingiustamente', title='Luogotenente Ingiustamente', npc='Ingiustamente (luogotenente)', scope='shared',
      text='«Ehi, quelle divise vi vanno larghe… voi non siete dei nostri! Preparatevi a uscire in barella!»', outcome='Lascia cadere la prima parte del codice: N.'),
    E(p=17, k='trainer', tid=268, slug='bluedryze', title='Luogotenente BluedRyze', npc='BluedRyze (luogotenente)', scope='shared',
      text='«Ehi, quelle divise vi vanno larghe… voi non siete dei nostri!»', outcome='Prima parte del codice: N.'),
    E(p=48, k='trainer', tid=269, slug='bradipop', title='Luogotenente Bradipop', npc='Bradipop (Paz)', scope='shared',
      text='«Aspettate un attimo… siete quei due di Torino! Stavolta siamo dentro casa nostra, non ci fregate come al Mercato Nero!»', outcome='Seconda parte del codice: I.'),
    E(p=48, k='trainer', tid=270, slug='tabernacolo', title='Luogotenente Tabernacolo', npc='Tabernacolo (Eddy)', scope='shared',
      text='«Stavolta siamo dentro casa nostra!»', outcome='Seconda parte del codice: I.'),
    E(p=99, k='trainer', tid=273, slug='sara', title='Luogotenente Sara', npc='Sara del Team Towers (luogotenente)', scope='shared',
      text='«Siete arrivati fin qui? Peccato, il nostro lavoro di squadra è imbattibile!»', outcome='Terza parte del codice: P.'),
    E(p=99, k='trainer', tid=274, slug='marta', title='Luogotenente Marta', npc='Marta (luogotenente)', scope='shared',
      text='«Il nostro lavoro di squadra è imbattibile!»', outcome='Terza parte del codice: P.'),
    E(p=91, k='trainer', tid=271, slug='elena', title='Luogotenente Elena', npc='Elena (luogotenente)', scope='shared',
      text='«Siete gli ultimi intrusi prima della Sala dei Bottoni… ma il codice non lo avrete mai!»', outcome='Quarta parte del codice: O.'),
    E(p=91, k='trainer', tid=272, slug='concetto', title='Luogotenente Concetto', npc='Concetto (luogotenente)', scope='shared',
      text='«Il codice non lo avrete mai!»', outcome='Quarta parte del codice: O.'),
    E(p=72, k='trainer', tid=275, slug='luca', title='Luca, capo del Team Towers', npc='Luca (Team Towers)', scope='shared',
      text=('«Siete arrivati fino a qui… e scommetto che avete corso attraverso ogni stanza senza fermarvi a pensare! Siete il simbolo di tutto ciò '
            'che odio nelle lotte moderne! Con i due Draghi al nostro fianco costringeremo la Lega a riscrivere ogni regola!»')),
    E(p=72, k='trainer', tid=276, slug='matteo', title='Matteo, capo del Team Towers', npc='Matteo (Team Towers)', scope='shared',
      text='Sistema i gemelli della giacca con un sorriso affaristico: «Preparatevi a una lezione di vera strategia… anche se dubito che riuscireste a capire le regole avanzate senza una guida adeguata.»'),
    # 7 dicembre 2026 (richiesta dell'utente): dopo Luca e Matteo i Draghi fuggono; le piattaforme di teletrasporto della base (73 e 71)
    # portano il giocatore 1 al Mulinello (Percorso 8) e il giocatore 2 al Vesuvio (luogo leggendario del Percorso 12). Battuti i Draghi
    # (senza cattura) il teletrasporto riporta all'uscita dell'Etna (1), dove c'è l'epilogo e AnimeeTopi consegna l'Abbonamento.
    E(p=72, k='npc', slug='risveglio', title='Il risveglio dei Draghi', scope='shared', req=['luca', 'matteo'],
      text='Luca cade in ginocchio. Sul terminale centrale compaiono ordini di spedizione per mezzo milione di scatole…',
      outcome=('Luca: «Matteo… cos’è quel file sul terminale centrale?! Perché ci sono ordini di spedizione per mezzo milione di scatole con il '
               'nostro simbolo?!» Matteo alza le spalle: «Suvvia, Luca! Secondo te avevo finanziato questa base dentro un vulcano per pura '
               'filosofia? A nessuno interessa se le lotte sono veloci o lente… a meno che non siano così complicate da costringere tutti i '
               'ragazzini d’Italia a comprare il mio gioco TOWERS! E ora che i Draghi sono quasi svegli—» In quel momento le macchine lasciate '
               'attive da Matteo liberano i due Draghi Leggendari, che emergono furiosi dal sonno millenario e fuggono: uno verso il Mulinello, '
               'l’altro verso il Vesuvio. Le piattaforme di teletrasporto ai lati della Sala dei Bottoni si accendono sulle loro tracce: '
               'Maggi raggiunge il Mulinello, Melia il Vesuvio.')),
    E(p=73, k='travel', slug='teletrasporto-mulinello', title='Teletrasporto verso il Mulinello', scope='shared', player=1, req=['risveglio'], price=0,
      to=('Percorso_8', 16),
      text='La piattaforma di teletrasporto di Matteo punta ancora sul Mulinello, dove è fuggito il Drago degli abissi. Maggi sale sulla piattaforma.'),
    E(p=71, k='travel', slug='teletrasporto-vesuvio', title='Teletrasporto verso il Vesuvio', scope='shared', player=2, req=['risveglio'], price=0,
      to=('Leggendario_Percorso_12', 20),
      text='La piattaforma di teletrasporto di Matteo punta ancora sul Vesuvio, dove è fuggito il Drago della brace. Melia sale sulla piattaforma.'),
    E(p=1, k='npc', slug='epilogo-arresto', title='All’uscita dell’Etna', npc='Sara (Capopalestra)', scope='shared',
      req=['Percorso_8:drago-mulinello', 'Leggendario_Percorso_12:drago-vesuvio'],
      text=('All’uscita dell’Etna c’è una scena trionfale: l’intero Team Towers, Jack, Frank e tutti i luogotenenti compresi, è ammanettato e '
            'scortato via dalle autorità. Luca e Matteo passano a testa bassa, senza più guardarsi. Dalla cella della Sala dei Bottoni esce, sana '
            'e salva, Sara, la capopalestra di Grosseto: «Non sapevo se qualcuno sarebbe mai arrivato fin qui… Grazie, ragazzi. La mia palestra vi '
            'aspetta, e stavolta senza sbarre.»')),
    E(p=1, k='npc', slug='epilogo-vik', title='Vik, per i Capipalestra', npc='Vik (Capopalestra)', scope='shared', req=['epilogo-arresto'],
      text=('Vik: «I capipalestra della nazione erano in allerta da giorni: è stato il sindaco di Reggio Calabria ad avvisarci, dopo avervi '
             'incontrati. Avete fatto quello che nessuno di noi è riuscito a fare. Parlo a nome di tutte le palestre: grazie.»')),
    E(p=1, k='npc', slug='epilogo-ben', title='Ben, l’ex sindaco', npc='Beniamino (sindaco)', scope='shared', req=['epilogo-arresto'],
      text=('Ben: «Ex sindaco, ormai. Mi sono dimesso dopo lo scandalo: un sindaco che si fa ingannare così non merita la fascia. Ma almeno '
             'una cosa giusta l’ho fatta, avvisare le palestre. Il resto l’avete fatto voi.»')),
    E(p=1, k='place', slug='abbonamento', title='Abbonamento a Vita sugli Spostamenti', npc='AnimeeTopi (Superquattro)', req=['epilogo-arresto'],
      # 8 dicembre 2026 (richiesta dell'utente): anche un Sacchettino Supremo a testa.
      reward={'abbonamento-spostamenti': 1, 'masterball': 1},
      text=('AnimeeTopi: «Avete salvato la nazione da una crisi senza precedenti! La Lega vi deve un favore enorme. Come riconoscimento ufficiale '
            'per ciò che avete fatto, vi consegniamo un premio riservato solo ai migliori: l’Abbonamento a Vita sugli Spostamenti!»'),
      outcome=('Teletrasporto sbloccato: sulla mappa principale clicca una città o un percorso già visitato e conferma il teletrasporto '
               '(un movimento). AnimeeTopi aggiunge anche un Sacchettino Supremo: cattura garantita.')),
    # 7 dicembre 2026 (sera): «Subito dopo aver ricevuto il Teletrasporto, il Prof. Arkamon li chiama segnalando i 3 sigilli risvegliati
    # dalle scosse dei Draghi» (ponte con la quest di Triniton). Battuta mia, dal riassunto del documento.
    E(p=1, k='npc', slug='chiamata-sigilli', title='Telefonata del Prof. Arkamon', npc='Prof. Arkamon', scope='shared', req=['abbonamento'],
      text='Il telefono squilla appena AnimeeTopi se ne va: è il Prof. Arkamon.',
      outcome=('Prof. Arkamon: «Melia, Maggi! Le scosse dei Draghi hanno risvegliato i tre sigilli di Triniton: la vecchia torre ferroviaria di '
               'Piacenza, l’altare rosso di Civitavecchia e l’osservatorio sullo Stretto di Reggio Calabria. Usate l’Abbonamento: a Piacenza '
               'svegliate Fausto, vi porterà dal primo guardiano. Quando tutti e tre i sigilli saranno caduti, raggiungetemi al laboratorio di '
               'Pordenone per il rito di fusione!»')),
]
NOTES['Nascondiglio_Team_Towers'] = ['Ogni coppia di luogotenenti: due battaglie (una per giocatore), una volta per la partita. La postazione del codice (111) richiede le quattro coppie.',
                                     '7 dicembre 2026 (richiesta dell’utente): dopo Luca e Matteo (72) il risveglio apre i teletrasporti 73 (giocatore 1 → Mulinello, Percorso 8) e 71 (giocatore 2 → Vesuvio, luogo leggendario del Percorso 12).',
                                     'Battuti i due Draghi si torna all’uscita (1): epilogo con Sara, Vik e Ben; AnimeeTopi consegna l’Abbonamento (Teletrasporto) a ciascun giocatore.',
                                     'Dopo l’Abbonamento la telefonata del Prof. (1) apre la quest di Triniton: Fausto a Piacenza, poi i tre sigilli, poi il rito a Pordenone. Battuta mia.']

# PERCORSO 10
R['Percorso_10'] = [
    # 8 dicembre 2026 (notte): la gara si annuncia all'arrivo sul Percorso 12; qui resta soltanto il premio alla prima Fusione
    # (l'evento di cattura non dipende dal luogo, quindi l'id resta quello del Percorso 10).
    E(p=1, k='capture_event', slug='gara-fusioni', title='Gara del Prof · la prima Fusione', npc='Prof. Arkamon', scope='shared', req=['Percorso_12:telefonata-prof'], coins=1500,
      text='Hai catturato (o ottenuto) una Fusione «(luce)» prima dell’altro giocatore: hai vinto la gara del Prof. Arkamon.',
      outcome='Il telefono squilla: «Ce l’hai fatta, una Fusione! Ti ho mandato la ricompensa promessa: 1.500 monete!»'),
    *bushes([(6, 'A'), (106, 'B'), (51, 'C'), (27, 'D')]),
    item(35, 'Ultra Sacchettino', {'ultra-sacchettino': 1}), item(44, 'Ultra Sacchettino', {'ultra-sacchettino': 1}),
    item(89, 'Iperpozione', {'hyper-potion': 1}), item(103, 'Iperpozione', {'hyper-potion': 1}),
    vendor(22),
    wanderer(63, 'Juddepi', 'Juddepi alza lo sguardo dal blocco da disegno: «Ferma lì, non muoverti: ti sto facendo un ritratto!» Qualche tratto di china, gira pagina e se ne va soddisfatta.'),
    E(p=14, k='trainer', tid=277, slug='gennaro', title='Elettricista Gennaro', npc='Elettricista Gennaro',
      text='Gennaro ti sfida.', outcome='«Il capopalestra di Foggia ha 6 Arkamon.»'),
    E(p=60, k='trainer', tid=278, slug='serena', title='Marinaia Serena', npc='Marinaia Serena',
      text='Serena ti sfida.', outcome='«Il capopalestra di Foggia usa Arkamon di tipo Elettro.»'),
    E(p=68, k='trainer', tid=279, slug='lorenzo', title='Allenatore Lorenzo', npc='Allenatore Lorenzo',
      text='«Un consiglio spassionato: a Foggia c’è gente dalle mani lunghe… tieni d’occhio la tua bici o il tuo monopattino quando entri nei locali!»'),
    E(p=84, k='trainer', tid=280, slug='nicola', title='Agricoltore Nicola', npc='Agricoltore Nicola',
      text='Nicola ti sfida.', outcome='«In questi cespugli potresti trovare esemplari di Constrix.»'),
    E(p=93, k='trainer', tid=281, slug='nadia', title='Esploratrice Nadia', npc='Esploratrice Nadia',
      text='Nadia ti sfida.', outcome='«Il capopalestra di Napoli ha 6 Arkamon.»'),
    E(p=77, k='trainer', tid=282, slug='ciro', title='Fattore Ciro', npc='Fattore Ciro',
      text='Ciro ti sfida.', outcome='«Il capopalestra di Napoli usa Arkamon di tipo Oscurità.»'),
]
NOTES['Percorso_10'] = ['Telefonata del Prof: parte da sola al pallino d’ingresso quando ci sono entrambi i giocatori.',
                        'Gli allenatori sono ai pallini 14, 60, 68, 84, 93, 77 nell’ordine del documento.',
                        'Juddepi al 63: nessuna battuta nel documento; la battuta della mangaka è mia (4 dicembre 2026).']

# FOGGIA
R['Foggia'] = [
    item(5, 'Pozione Max', {'max-potion': 1}), item(14, 'Pozione Max', {'max-potion': 1}),
    item(37, 'Cura totale', {'full-heal': 1}), item(58, 'Cura totale', {'full-heal': 1}),
    market(19),
    *bike_shop(32, 'Foggia'),
    flyer_npc(22, 'volantino-1'), flyer_npc(26, 'volantino-2'),
    E(p=3, k='trainer', tid=283, slug='nicola', title='Allenatore Nicola', npc='Allenatore Nicola',
      text='Nicola ti sfida.', outcome='«L’Arkamon più forte del capopalestra è Ampereel (luce).»'),
    E(p=51, k='trainer', tid=284, slug='stefania', title='Violinista Stefania', npc='Violinista Stefania',
      text='Stefania ti sfida.', outcome='«L’asso del capopalestra ha una mossa di tipo Acqua.»'),
    E(p=17, k='trainer', tid=285, slug='antonia', title='Fruttivendola Antonia', npc='Fruttivendola Antonia',
      text='«Stai attento ai furti: nelle ultime settimane questi malfattori hanno fatto scorta di bici e monopattini.»'),
    E(p=39, k='trainer', tid=286, slug='pio', title='Tifoso Pio', npc='Tifoso Pio',
      text='Pio ti sfida.', outcome='«L’asso del capopalestra ha una mossa che cura dall’avvelenamento.»'),
    edicola(44, ('LA GAZZETTA DEL MEZZOGIORNO — CROLLA IL TEAM TOWERS: ARRESTATI LUCA E MATTEO DOPO L’ASSALTO ALL’ETNA! Si conclude con un '
                 'maxi-blitz la crisi che aveva paralizzato il Sud: i due leader del movimento «Towers» e tutti i loro luogotenenti sono stati '
                 'arrestati dopo che due giovani allenatori hanno sventato il loro piano nel cratere dell’Etna, liberando la capopalestra di Grosseto '
                 'e placando due leggendarie creature draconiche. Clamoroso il retroscena: dietro la crociata di Luca per «rallentare» le lotte, il '
                 'socio Matteo nascondeva un magazzino da mezzo milione di scatole del gioco «Towers». Dopo le dimissioni dell’ex sindaco di Reggio '
                 'Calabria, la Lega ha espresso profonda gratitudine ai due giovani salvatori della nazione.')),
    E(p=29, k='gym', tid=287, slug='palestra', title='Palestra di Foggia · Falsh', npc='Falsh (Capopalestra)',
      text='Il capopalestra di Foggia accoglie gli sfidanti con spirito avventuroso e disciplina marziale: tipo Elettro.'),
    *safari(47, 'Foggia', 287, 'ABCD'),
    # 8 dicembre 2026 (notte, richiesta dell'utente): il furto manda in Questura a sporgere denuncia; il verbale lo dà la Questura.
    E(p=29, k='victory_event', slug='furto-bicicletta', title='Furto della Bicicletta', scope='shared', req_items={'bicycle': 1},
      loss={'bicycle': 1},
      text='Esci dalla palestra con la medaglia… e dove avevi parcheggiato la Bicicletta trovi solo la catena tagliata per terra!',
      outcome='Ti hanno rubato la Bicicletta! Vai subito in Questura a sporgere denuncia.'),
    # 8 dicembre 2026 (notte, richiesta dell'utente): il furto manda in Questura a sporgere denuncia; il verbale lo dà la Questura.
    E(p=29, k='victory_event', slug='furto-monopattino', title='Furto del Monopattino', scope='shared', req_items={'scooter': 1},
      loss={'scooter': 1},
      text='Esci dalla palestra con la medaglia… e dove avevi parcheggiato il Monopattino trovi solo la catena tagliata per terra!',
      outcome='Ti hanno rubato il Monopattino! Vai subito in Questura a sporgere denuncia.'),
    E(p=32, k='place', slug='recupero-bicicletta', title='Asciugamano · recupera la Bicicletta', npc='Asciugamano (ricettatore)', req_gyms=[287],
      cost_items={'verbale-bicicletta': 1}, reward={'bicycle': 1}, coins=300,
      text='Un tipo col cappuccio cerca di rivendere la tua Bicicletta come «usato garantito da collezione». Mostragli il verbale della Questura.',
      outcome='Il ladruncolo scappa terrorizzato e abbandona la Bicicletta sul marciapiede. In Questura ti premiano con 300 monete.'),
    E(p=32, k='place', slug='recupero-monopattino', title='Asciugamano · recupera il Monopattino', npc='Asciugamano (ricettatore)', req_gyms=[287],
      cost_items={'verbale-monopattino': 1}, reward={'scooter': 1}, coins=300,
      text='Un tipo col cappuccio cerca di rivendere il tuo Monopattino come «usato garantito da collezione». Mostragli il verbale della Questura.',
      outcome='Il ladruncolo scappa terrorizzato e abbandona il Monopattino sul marciapiede. In Questura ti premiano con 300 monete.'),
    *[E(p=34, k='place', slug=f'denuncia-{slug}', title=f'Questura · denuncia il furto {of}', npc='Ispettore della Questura', scope='shared',
        req=[f'furto-{slug}'], reward={verbale: 1},
        text=f'L’ispettore ascolta il racconto del furto {of} davanti alla palestra e compila la denuncia.',
        outcome=('Ecco il verbale. «È sicuramente quel ricettatore Asciugamano che bazzica vicino al Negozio Bici/Monopattino: mostragli '
                 'il verbale e restituirà il mezzo.»'))
      for slug, of, verbale in (('bicicletta', 'della Bicicletta', 'verbale-bicicletta'), ('monopattino', 'del Monopattino', 'verbale-monopattino'))],
    E(p=34, k='place', slug='questura', title='Questura', npc='Ispettore della Questura', repeatable=True, req_gyms=[287],
      text=('L’ispettore sbuffa guardando i monitor: «Anche stavolta davanti alla palestra? È sicuramente quel ricettatore Asciugamano che bazzica '
            'vicino al Negozio Bici/Monopattino! Se andate a incastrarlo davanti al negozio vi diamo mandato pieno!»')),
]
NOTES['Foggia'] = ['8 dicembre 2026 (richiesta dell’utente): Questura (34) e Asciugamano (32) solo dopo la palestra di Foggia.',
                   'Furto del mezzo: evento automatico dopo la vittoria in palestra, al primo vincitore che possiede la Bicicletta o il Monopattino (se li ha entrambi, li perde entrambi). Il verbale si consegna ad Asciugamano al negozio 32, che restituisce il mezzo con 300 monete della Questura.',
                   'Volantini ai pallini 22 e 26 (schedatura precedente: il documento non li cita a Foggia).']

# PERCORSO 11
NOTES['Percorso_11'] = ['Area segreta del dopo-gioco (Oniros): solo cespugli, senza pallini indicati nel documento. Nessun contenuto nuovo.']

# PERCORSO 12
R['Percorso_12'] = [
    # 8 dicembre 2026 (notte, richiesta dell'utente): la gara del Prof. parte appena un giocatore entra nel Percorso 12 (accesso da Foggia,
    # 39/31), non più sul Percorso 10 con entrambi i giocatori.
    E(p=39, k='event', slug='telefonata-prof', title='Telefonata del Prof. Arkamon · la gara delle Fusioni', npc='Prof. Arkamon', scope='shared',
      text=('Squillano i telefoni di entrambi: «Melia, Maggi! La nascita di Triniton ha generato un’eco naturale in tutto il Sud: sono state avvistate '
            'vere e proprie Fusioni selvatiche nei dintorni di Foggia e Napoli! Facciamo una gara amichevole: il primo che ne cattura una avrà una '
            'ricompensa speciale. State attenti: sono molto più forti del normale!»')),
    *bushes([(68, 'A'), (44, 'B'), (117, 'C'), (16, 'D')]),
    vendor(64),
    item(6, 'Ultra Sacchettino', {'ultra-sacchettino': 1}), item(75, 'Boost danno', {'boost-damage': 1}),
    item(89, 'Ultra Sacchettino', {'ultra-sacchettino': 1}),
    wanderer(115, 'Ggino', 'Ggino si liscia i baffoni, ti squadra dall’alto in basso e proclama solenne il nuovo piano quinquennale del Percorso 12. Poi riparte a passo di parata.'),
    E(p=21, k='trainer', tid=288, slug='valerio', title='Allenatore Valerio', npc='Allenatore Valerio',
      text='Valerio ti sfida.', outcome='«Il capopalestra di Napoli usa solo Arkamon di tipo Oscurità.»'),
    E(p=49, k='trainer', tid=289, slug='claudia', title='Stratega Claudia', npc='Stratega Claudia',
      text='Claudia ti sfida.', outcome='«Il capopalestra di Napoli ha 6 Arkamon.»'),
    E(p=80, k='trainer', tid=290, slug='irene', title='Ricercatrice Irene', npc='Ricercatrice Irene',
      text='Irene ti sfida.', outcome='«A Napoli c’è un mercatino che vende merce di basso valore.»'),
    E(p=100, k='trainer', tid=291, slug='raffaele', title='Osservatore Raffaele', npc='Osservatore Raffaele',
      text='Raffaele ti sfida.', outcome='«Il primo Arkamon del capopalestra di Napoli ha una mossa Elettro.»'),
]
NOTES['Percorso_12'] = ['Gara del Prof: la telefonata parte quando il primo giocatore entra (39/31); poi 1.500 monete al primo che cattura o ottiene una Fusione «(luce)» (evento di cattura `doc-percorso-10-gara-fusioni`).',
                        'Ggino al 115: nessuna battuta nel documento; la battuta del «piano quinquennale» è mia (4 dicembre 2026).']

# NAPOLI
R['Napoli'] = [
    item(1, 'Pozione Max', {'max-potion': 1}), item(19, 'Cura totale', {'full-heal': 1}), item(22, 'Pozione Max', {'max-potion': 1}),
    market(5),
    *bike_shop(17, 'Napoli'),
    E(p=35, k='trainer', tid=292, slug='assunta', title='Allenatrice Assunta', npc='Allenatrice Assunta',
      text='Assunta ti sfida.', outcome='«Il primo Arkamon del capopalestra ha una mossa che può paralizzare.»'),
    E(p=23, k='trainer', tid=293, slug='aniello', title='Allenatore Aniello', npc='Allenatore Aniello',
      text='Aniello ti sfida.', outcome='«Il primo Arkamon del capopalestra è Felvex.»'),
    E(p=14, k='trainer', tid=294, slug='gennaro', title='Tifoso Gennaro', npc='Tifoso Gennaro',
      text='Gennaro ti sfida.', outcome='«L’Arkamon più forte del capopalestra è Nightmare.»'),
    E(p=9, k='trainer', tid=295, slug='gaetano', title='Compare Gaetano', npc='Compare Gaetano',
      text='«Ehi, te lo dico sottovoce: se vai al punto 11 trovi della merce di qualità assurda a bassissimo prezzo… roba da veri intenditori!»'),
    E(p=11, k='scam', slug='truffatore', title='Manlio, venditore ambulante', npc='Manlio (venditore truffatore)', price=50,
      text='«Uagliò, vieni qua! Oggi ti faccio fare l’affare della vita: “Pozioni Miracolose” e “Mega-Ultra Sacchettini Dorati”, tutto a sole 50 monete! Prendere o lasciare!»',
      outcome='Compri l’affare della vita… La “Pozione Miracolosa” è acqua colorata e il “Sacchettino Dorato” è un sacchetto di plastica verniciato. Quando torni a protestare, il truffatore non c’è più.'),
    edicola(25, ('IL CORRIERE DI NAPOLI — ALLERTA RARITÀ SUI PERCORSI 12 E 13: AVVISTATE NUOVE SPECIE DI ARKAMON! Decine di testimoni giurano di aver '
                 'incontrato esemplari inediti che combinano le caratteristiche di due Arkamon in un solo corpo. Molti allenatori si stanno già '
                 'dirigendo verso quei percorsi. Dal laboratorio di Pordenone il Prof. Arkamon parla di un «effetto risonanza naturale» e invita i '
                 'novellini alla prudenza: i nuovi esemplari sono molto più forti e aggressivi.')),
    E(p=27, k='gym', tid=296, slug='palestra', title='Palestra di Napoli · Med', npc='Med (Capopalestra)',
      text='In una sala illuminata da luci violacee: «Siete arrivati fino all’ombra del Vesuvio… Vediamo se riuscite a non perdervi nel buio dei miei 6 Arkamon di tipo Oscurità.»'),
    *safari(39, 'Napoli', 296, 'ABCD'),
]

# PERCORSO 13 (pittura «Percorso_13.png»)
R['Percorso_13'] = [
    *bushes([(14, 'A'), (23, 'B')]),
    vendor(22),
    item(18, 'Cura totale', {'full-heal': 1}), item(29, 'Boost danno', {'boost-damage': 1}),
    E(p=9, k='trainer', tid=297, slug='mattia', title='Collezionista Mattia', npc='Collezionista Mattia',
      text='«Sono qui per catturare la specie nuova!»'),
    E(p=26, k='trainer', tid=298, slug='samuele', title='Allenatore Samuele', npc='Allenatore Samuele',
      text='«Sto cercando l’Arkamon di cui tanto si parla: si dice che abbia i colori dell’arcobaleno!»'),
    E(p=16, k='trainer', tid=299, slug='giacomo', title='Sfidante Giacomo', npc='Sfidante Giacomo',
      text='«Ho catturato l’Arkamon nuovo ma non è presente né nella mia squadra né nel box!»'),
    E(p=19, k='trainer', tid=300, slug='noemi', title='Avventuriera Noemi', npc='Avventuriera Noemi',
      text='«A quanto pare il nuovo Arkamon ha un’affinità con alcune specie di Arkamon autoctone.»'),
    E(p=34, k='trainer', tid=301, slug='davide', title='Viaggiatore Davide', npc='Viaggiatore Davide',
      text='Davide ti sfida.', outcome='«Alla palestra di Pescara si entra solo in coppia, non da soli.»'),
    E(p=30, k='trainer', tid=302, slug='elisa', title='Vulcanologa Elisa', npc='Vulcanologa Elisa',
      text='Elisa ti sfida.', outcome='«Alla palestra di Pescara si entra solo in coppia, non da soli.»'),
]
NOTES['Percorso_13'] = ['Allenatori ai pallini 9, 26, 16, 19, 34, 30 della foto nell’ordine del documento.',
                        'Il personaggio senza nome al 12 è tolto (decisione dell’utente del 3 dicembre 2026).']

# PERCORSO 14 (pittura «Percorso_14.png»)
R['Percorso_14'] = [
    *bushes([(19, 'A'), (40, 'B')]),
    item(11, 'Ultra Sacchettino', {'ultra-sacchettino': 1}), item(15, 'Boost velocità', {'boost-speed': 1}),
    item(28, 'Boost velocità', {'boost-speed': 1}), item(39, 'Ultra Sacchettino', {'ultra-sacchettino': 1}),
    vendor(45),
    wanderer(5, 'Vincent', 'Vincent, avvolto nel suo trench, ti fissa in silenzio, sfoglia un grosso libro rosso e se ne va senza dire una parola.'),
    E(p=22, k='trainer', tid=303, slug='alessio', title='Sfidante Alessio', npc='Sfidante Alessio',
      text='Alessio ti sfida.', outcome='«A Pescara ci sono degli allenatori famosissimi da poter sfidare.»'),
    E(p=25, k='trainer', tid=304, slug='greta', title='Acrobata Greta', npc='Acrobata Greta',
      text='Greta ti sfida.', outcome='«La palestra di Pescara non ha un capopalestra: è una sfida tra due sfidanti che hanno almeno 5 medaglie.»'),
    E(p=13, k='trainer', tid=305, slug='simone', title='Giornalista Simone', npc='Giornalista Simone',
      text='Simone ti sfida.', outcome='«Tra gli Arkamon dei vip di Pescara ci sono Piox e Crawgoyle (luce).»'),
    E(p=33, k='trainer', tid=306, slug='azzurra', title='Veterana Azzurra', npc='Veterana Azzurra',
      text='Azzurra ti sfida.', outcome='«Tra gli Arkamon dei vip di Pescara ci sono Cerebron (luce) e Mumpox.»'),
]
NOTES['Percorso_14'] = ['La foto segna 4 cespugli (19, 40, 29, 32), il Database e il documento 2: inseriti A al 19 e B al 40.',
                        'Allenatori ai pallini 22, 25, 13, 33 della foto nell’ordine del documento.',
                        'Ultra Arkaball all’11 = Ultra Sacchettino.']

# PESCARA
R['Pescara'] = [
    item(20, 'Iperpozione', {'hyper-potion': 1}), item(33, 'Iperpozione', {'hyper-potion': 1}),
    market(3),
    *bike_shop(8, 'Pescara'),
    # 7 dicembre 2026 (sera): servono 5 medaglie a entrambi (Acrobata Greta); chi perde riceve l'appuntamento con Poggio sul Percorso 15.
    E(p=17, k='duel', slug='arena', title='Arena di Pescara', npc='Annunciatore dell’Arena', scope='shared', min_gyms=5,
      rewards={'loser': {'sfida-poggio': 1}},
      text=('«I migliori sfidanti si sfideranno nell’Arena!» Non c’è un capopalestra: Melia e Maggi si affrontano 1 contro 1. Il vincitore entra nel '
            'Percorso 15 dalla corsia prioritaria, il perdente dall’uscita secondaria… dove lo aspetta Poggio.'),
      outcome='La sfida dell’Arena è conclusa: il Safari della città è aperto.'),
    E(p=11, k='trainer', tid=307, slug='rob', title='Rob McQuack', npc='Rob McQuack',
      text='«Ehi, Paperi! Qui la cultura pop è di casa, e la vostra storia finora sembra scritta davvero bene… ma prima del finale di stagione voglio vedere come ve la cavate sul campo!»'),
    E(p=23, k='trainer', tid=308, slug='re', title='Il Re', npc='Il Re',
      text='«Vi credete già i campioni indiscussi solo perché siete arrivati fin qui? Davanti al Re si dimostra il proprio valore turno dopo turno. Fatevi sotto!»'),
    E(p=30, k='trainer', tid=309, slug='massicande', title='Massicande', npc='Massicande',
      text='«Allenamento costante, zero paura e determinazione assoluta! Proprio come un vero spadaccino a tre spade, io non faccio mai un passo indietro!»'),
    E(p=42, k='trainer', tid=310, slug='caverna', title='Caverna di Platone', npc='Caverna di Platone',
      text='«Siete sicuri che queste medaglie vi mostrino la vera realtà della Lega, o state solo inseguendo delle ombre proiettate sul muro della caverna?»'),
    E(p=48, k='trainer', tid=311, slug='namek', title='Abitante di Namek', npc='Abitante di Namek',
      text='«Percepisco un’aura davvero insolita provenire dai vostri Arkamon… vediamo se la vostra forza combattiva è all’altezza delle leggende!»'),
    E(p=50, k='trainer', tid=312, slug='sommobuta', title='Sommobuta', npc='Sommobuta',
      text='«Di sfide mediocri e combattimenti scritti coi piedi ne ho visti fin troppi, ragazzi. Fatemi vedere una lotta degna di una recensione positiva… o vi boccio senza pietà!»'),
    *[E(**{**s, 'req': ['arena'], 'gym': None}) for s in safari(37, 'Pescara', None, 'ABCD')],
    E(p=26, k='concert', slug='concerto', title='Stadio · Concerto delle BLACKPINK', turns=1, reward={'boost-speed': 1},
      text=('Un boato di musica pop arriva dallo Stadio, illuminato di rosa e nero per la tappa italiana del tour mondiale delle BLACKPINK. '
            'Migliaia di fan (Blink) con i lightstick luminosi affollano i cancelli e gli spalti. Entri a vedere il concerto?'),
      outcome='Resti travolto dallo show fino al bis finale tra coriandoli rosa e neri; all’uscita trovi sugli spalti un Boost velocità.'),
    # 4 dicembre 2026: i personaggi davanti ai tornelli, prima inglobati nel testo del concerto.
    E(p=26, k='npc', slug='fuori-ai-cancelli', title='Stadio · Fuori ai cancelli', repeatable=True,
      text='Resti fuori ai cancelli e ascolti la musica gratis, senza perdere turni: i tuoi Arkamon sembrano persino più carichi del solito!'),
    E(p=26, k='npc', slug='fan', title='I Fan (Blink)', npc='I Fan (Blink)', repeatable=True,
      text='Davanti ai tornelli un gruppo di fan esaltatissimi balla e canta a squarciagola, agitando i lightstick rosa e neri.'),
    E(p=26, k='npc', slug='the-man', title='The Man', npc='The Man', repeatable=True,
      text=('«Ma quale Arena e quali medaglie?! Stasera ci sono le BLACKPINK allo Stadio di Pescara! Perfino quei sei scappati di casa che girano '
            'per i percorsi hanno provato a imbucarsi senza biglietto, ma la security li ha rimbalzati all’istante!»')),
    E(p=26, k='npc', slug='w4kk0', title='W4kk0', npc='W4kk0', repeatable=True,
      text='«Se entrate sugli spalti attenti alla calca sotto il palco… è impossibile uscire prima della fine del bis!»'),
    E(p=26, k='npc', slug='bagarino', title='Il Bagarino sospetto', npc='Bagarino sospetto', repeatable=True,
      text='Un tipo con gli occhiali scuri si avvicina di soppiatto: «Psst! Biglietti sotto il palco, prezzo d’amico… autentici, eh!» Poi, vista la security, sparisce tra la folla.'),
    E(p=44, k='place', slug='giornale', title='Il Corriere della Sera', repeatable=True,
      text=('«RIAPERTO IL PERCORSO 3 SOPRA MILANO, MA È ALLERTA LUCI NEI CIELI» — Dopo l’arresto dei vertici del Team Towers le autorità hanno rimosso i '
            'blocchi sui sentieri alpini sopra Milano. Gli escursionisti segnalano interferenze alle bussole e un bagliore violaceo dalla vetta: un '
            'vecchio alpinista giura che «il guardiano venuto dalle stelle si è ridestato».\n'
            '«MISTERO ALLE PORTE DI FOGGIA: ALLENATORI COLPITI DA SOGNI LUCIDI SUL PERCORSO 11» — Il sentiero nebbioso all’uscita di Foggia è teatro di '
            'strani fenomeni: chi si avvicina ai cespugli sente sussurri e vede miraggi di Arkamon mai esistiti. Le autorità sconsigliano l’accesso a '
            'chi non possiede almeno sei medaglie.')),
]
NOTES['Pescara'] = ['Stadio (26): oltre al concerto, i personaggi davanti ai tornelli (I Fan, The Man, W4kk0, il Bagarino sospetto) e l’ascolto gratis fuori ai cancelli. La battuta del Bagarino è mia: il documento lo nomina soltanto. Il premio è il Boost velocità (il documento dice anche «oppure 1 Ultra Sacchettino»).',
                    'Arena (17): sfida 1 contro 1 fra i giocatori, una volta per la partita, con entrambi sul pallino e almeno 5 medaglie ciascuno. Conclusa la sfida (comunque finisca) il Safari è aperto. Chi perde riceve l’«Appuntamento con Poggio»: solo lui può sfidare Poggio al pallino 1 del Percorso 15. L’ingresso del vincitore al pallino 9 resta al Master.',
                    'Concerto e giornale: il documento dice «casella a scelta del Master». Ho scelto i pallini 26 (concerto) e 44 (giornale): spostali dall’Admin se preferisci.',
                    'Chi resta fuori dallo stadio ascolta gratis: non serve un’interazione.']

# PERCORSO 15 · Parte 1 (pittura «Percorso_15-1.png»)
R['Percorso_15'] = [
    E(p=1, k='trainer', tid=313, slug='poggio', title='Poggio', npc='Poggio (rivale)', req_items={'sfida-poggio': 1},
      text=('Poggio ti aspetta con le braccia conserte: «Guarda un po’ chi si rivede… e pure da solo, perché hai perso all’arena, vero? Sempre il '
            'solito poraccio. Vuoi davvero andare alla Lega? Prima vediamo se riesci a reggere!» (sfida per chi ha perso all’Arena)'),
      outcome='Comunque vada, Poggio richiama Triniton e sparisce nel nulla, lasciando libero il passaggio.'),
    item(16, 'Ultra Sacchettino', {'ultra-sacchettino': 1}), item(26, 'Ultra Sacchettino', {'ultra-sacchettino': 1}),
    *bushes([(4, 'A'), (11, 'B'), (18, 'C'), (23, 'D'), (30, 'E'), (34, 'F')]),
    E(p=6, k='trainer', tid=314, slug='claudio', title='Allenatore Claudio', npc='Allenatore Claudio',
      text='Claudio ti sfida.', outcome='«L’ultima sfida prima della Lega è affrontare un centurione al suo ingresso: Lempo o Carmen.»'),
    E(p=15, k='trainer', tid=315, slug='lavinia', title='Studiosa Lavinia', npc='Studiosa Lavinia',
      text='Lavinia ti sfida.', outcome='«L’ultima sfida prima della Lega è affrontare un centurione al suo ingresso: Lempo o Carmen.»'),
    E(p=19, k='trainer', tid=316, slug='ruggero', title='Veterano Ruggero', npc='Veterano Ruggero',
      text='Ruggero ti sfida.', outcome='«I Superquattro non sono 4: sono ben 8!»'),
    E(p=28, k='trainer', tid=317, slug='niccolo', title='Astronomo Niccolò', npc='Astronomo Niccolò',
      text='Niccolò ti sfida.', outcome='«Ogni Superquattro ha Arkamon non tutti dello stesso tipo.»'),
    E(p=25, k='place', slug='verso-parte-2', title='Verso la seconda parte', repeatable=True,
      text='Da qui si prosegue verso la seconda parte del Percorso 15 (passaggio dalla mappa principale).'),
    E(p=36, k='place', slug='verso-parte-2-b', title='Verso la seconda parte', repeatable=True,
      text='Da qui si prosegue verso la seconda parte del Percorso 15 (passaggio dalla mappa principale).'),
]
NOTES['Percorso_15'] = ['Poggio al pallino 1: lo sfida solo chi ha perso all’Arena (oggetto «Appuntamento con Poggio», 7 dicembre 2026).',
                        'Ingresso della Parte 1 portato al pallino 1. Il vincitore dell’Arena che entra al 9 lo sposta il Master.']

# PERCORSO 15 · Parte 2 (pittura «Percorso_15-2.png»)
P2 = [(4, 318, 'gregorio', 'Tattico Gregorio', '«Pur essendoci 8 Superquattro, nella scalata per diventare campione ne vanno affrontati solo quattro.»'),
      (7, 319, 'viola', 'Erborista Viola', '«Il primo Superquattro è Damiano, e ha almeno un Arkamon di tipo Terra.»'),
      (11, 320, 'riccardo', 'Illusionista Riccardo', '«Il primo Superquattro è FedeAsc, e ha almeno un Arkamon di tipo Fuoco.»'),
      (14, 321, 'maurizio', 'Arbitro Maurizio', '«L’Arkamon più forte di Damiano è Crawgoyle (luce).»'),
      (18, 322, 'manuel', 'Sfiduciato Manuel', '«L’Arkamon più forte di FedeAsc è Tecton.»'),
      (15, 323, 'mirko', 'Allenatore Mirko', '«Da quando è stata istituita la Lega nessuno ha mai superato i Superquattro: non c’è mai stato un campione ufficiale.»'),
      (27, 324, 'gaia', 'Fotoreporter Gaia', None),
      (35, 325, 'filippo', 'Analista Filippo', '«La Via Vittoria è l’ultima zona in cui allenarsi prima della Lega, ed è la più competitiva: qui ci sono allenatori che hanno già affrontato la Lega o hanno abbastanza medaglie per farlo.»'),
      (37, 326, 'flavio', 'Ranger Flavio', '«Dopo Damiano, che ha Arkamon di tipo Fuoco e Terra, ti troverai davanti Ceccio, che ha almeno un Arkamon di tipo Acqua.»'),
      (42, 327, 'silvano', 'Guardiano Silvano', '«Dopo FedeAsc, che ha Arkamon di tipo Fuoco e Terra, ti troverai davanti Paradox, che ha almeno un Arkamon di tipo Elettro.»'),
      (44, 328, 'corrado', 'Istruttore Corrado', '«L’Arkamon più forte di Ceccio è Volturn.»'),
      (53, 329, 'ottavio', 'Araldo Ottavio', '«L’Arkamon più forte di Paradox è Ampereel (luce).»')]
R['Via_Vittoria_3'] = [
    *[E(p=p, k='trainer', tid=t, slug=s, title=n, npc=n,
        text=(f'{n.split()[-1]} ti sfida.' if o else '«Quando arrivi a Roma, non fiondarti subito dai Superquattro: esplora tutta la città, potrebbe riservarti delle sorprese molto gradevoli.»'),
        **({'outcome': o} if o else {})) for p, t, s, n, o in P2],
    item(23, 'Boost danno', {'boost-damage': 1}), item(38, 'Boost danno', {'boost-damage': 1}),
    *bushes([(2, 'G'), (9, 'H'), (15, 'I'), (17, 'J'), (21, 'K'), (29, 'L'), (34, 'M'), (40, 'N'), (47, 'O'), (50, 'P')]),
]
NOTES['Via_Vittoria_3'] = ['Il documento elenca il 15 due volte (Mirko e un cespuglio): Mirko e il cespuglio I stanno sullo stesso pallino.',
                           'I 16 cespugli del Database (A–P) sono divisi: A–F nella Parte 1, G–P nella Parte 2.',
                           'Uscita 1 verso Grosseto: chiusa fino alla Lega (strada rossa). Uscita 33 «Percorso 1»: da verificare.']

# ROMA
R['Roma'] = [
    # 8 dicembre 2026 (richiesta dell'utente): «dopo la Via Vittoria si sbloccano i percorsi 3 e 11». L'arrivo a Roma dal Percorso 15
    # (ingresso 37 per il giocatore 1, 42 per il giocatore 2) apre le porte dei leggendari a quel giocatore.
    *[E(p=p, k='event', slug='fine-via-vittoria', title='Fine della Via Vittoria', npc='Prof. Arkamon', player=player,
        text=('Il telefono vibra appena varchi le porte di Roma: è il Prof. Arkamon. «Hai percorso tutta la Via Vittoria! Mi arrivano strane '
              'letture dai Percorsi 3 e 11: le porte dei luoghi leggendari si sono aperte. Lassù ti aspettano Voider e Oniros.»'))
      for p, player in ((37, 1), (42, 2))],
    # 8 dicembre 2026: l'ingresso della Lega (14 della foto) con il segnalino consegnato dall'utente.
    E(p=14, k='place', slug='ingresso-lega', title='Ingresso della Lega', repeatable=True,
      text=('Le porte della Lega di Roma. Con le otto medaglie si passa da «Verso Lega di Roma»: dall’arena si sale alle Sale della Lega, '
            'dove i Superquattro si sfidano uno dopo l’altro.')),
    item(13, 'Pozione Max', {'max-potion': 1}), item(19, 'Pozione Max', {'max-potion': 1}),
    market(4),
    E(p=28, k='trainer', tid=330, slug='lempo', title='Centurione Lempo', npc='Lempo (centurione)',
      text='«Sei arrivato fino a Roma? Sappi che qui alla Lega non contano solo le medaglie, ma anche quanto conosci la storia di questo Paese!»'),
    E(p=44, k='trainer', tid=331, slug='carmen', title='Centurione Carmen', npc='Carmen (centurione)',
      text='«Volevo tornare verso Civitavecchia dall’uscita 33, ma c’è ancora mezzo cantiere aperto per quella benedetta pista ciclabile… almeno qui in città c’è il negozio di Cicciogamer a tenerci su di morale!»'),
    E(p=10, k='place', slug='stadio', title='Stadio di Roma', repeatable=True,
      text='L’imponente stadio della Capitale risuona dei cori dei tifosi.'),
    E(p=10, k='place', slug='stadio-maglia', title='Stadio di Roma · i tifosi della Lazio', npc='Tifoso della Lazio', req_items={'maglia-lazio': 1}, reward={'boost-speed': 1},
      text='Fuori dai cancelli i tifosi notano la Maglia della Lazio: «Daje, uno dei nostri!»',
      outcome='Ti battono il cinque e ti regalano un Boost velocità.'),
    E(p=48, k='npc', slug='cicciogamer', title='Negozio di Cicciogamer', npc='Cicciogamer', repeatable=True,
      text='«Bella ragazzi, benvenuti! Qui ci si prepara come veri capibranco!» Gadget, cornetti caldi e trofei di caccia, come il «Cornetto del Capobranco».'),
    E(p=48, k='vendor', slug='cornetto', title='Cicciogamer · Cornetto del Capobranco', npc='Cicciogamer', price=700, items={'cornetto-capobranco': 1},
      text='Il Cornetto del Capobranco: tutti gli HP e nessuno status, come Pozione Max e Cura totale insieme. Prezzo scontato: 700 monete.',
      bought='Compri un Cornetto del Capobranco, ancora caldo.'),
    E(p=31, k='place', slug='biblioteca', title='Biblioteca di Roma', repeatable=True,
      text=('«Quattro creature supreme reggono gli equilibri del mondo da prima che esistessero le Leghe. Due appartengono alla Terra e alle Acque: i '
            'Draghi Gemelli, uno custode degli abissi del Mulinello e l’altro signore della brace sotto il Vesuvio. Uniti aiutano chi ha cuore puro, ma '
            'guai a metterli l’uno contro l’altro. Due non appartengono a questo cielo: gli Alieni delle Stelle. Il primo, noto come Voider, precipitò '
            'secoli fa tra le vette sopra Milano, dove aiutò a fermare un folle conquistatore diretto oltre confine. Il secondo è appena sceso '
            'dall’orbita lungo il Percorso 15. E nei testi più apocrifi si sussurra di una quinta entità onirica, dormiente in un sentiero dimenticato '
            'vicino Foggia (Oniros), che si desta solo quando i campioni raggiungono la vetta.»')),
    E(p=6, k='npc', slug='puzzle-1', title='Puzzle 1 · Cloirid', npc='Cloirid',
      text='«Quale sport ha visto sfidarsi faccia a faccia Livio e Maggi in un video dal titolo epico “Lo scontro Apocalittico che deciderà il futuro”?»',
      outcome='Risposta giusta: si apre lo scomparto e ottieni il Frammento 1 della Foto.', solutions='Basket'),
    E(p=38, k='npc', slug='puzzle-2', title='Puzzle 2 · Tommaso', npc='Tommaso',
      text='«Chi fu (o chi furono) l’ospite della live meno recente caricata sul canale YouTube Arkanight?»',
      outcome='Risposta giusta: si apre lo scomparto e ottieni il Frammento 2 della Foto.', solutions='(risposta da indicare nel documento)'),
    E(p=21, k='npc', slug='puzzle-3', title='Puzzle 3 · Evion', npc='Evion',
      text='«Contro quale “villain” della community si scontrò Dellimellow in una storica live del canale?»',
      outcome='Risposta giusta: ottieni il Frammento 3 della Foto.', solutions='Axility'),
    E(p=1, k='place', slug='casa-qualche-d-uno', title='Casa di Qualche_D_Uno', req=['puzzle-1', 'puzzle-2', 'puzzle-3'],
      locked='La porta blindata ha una fessura per una fotografia divisa in 3 frammenti.',
      text='Ricomposta la foto di loro tre con i 3 frammenti, la porta si apre.',
      outcome='Sorpresa per Qualche_D_Uno: il Master attiva il link segreto preparato da Andrea.'),
]
NOTES['Roma'] = ['I tre puzzle si completano quando il Master conferma la risposta (il giocatore preme «Interagisci» dopo aver risposto). Il Puzzle 2 non ha ancora la risposta nel documento.',
                 'Negozio di Cicciogamer (48): vende il Cornetto del Capobranco a 700 monete, una volta a testa (prezzo provvisorio).',
                 'Stadio (10): chi possiede la Maglia della Lazio riceve dai tifosi un Boost velocità, una volta.']

# PORDENONE (6 dicembre 2026, richiesta dell'utente): la mamma dà i soldi di partenza, 1.000 monete a ciascuno;
# il primo che interagisce li riceve per entrambi. Sta al pallino 9, da cui si parte per Venezia.
R['Pordenone'] = [
    E(p=9, k='npc', slug='mamma', title='La mamma', npc='Mamma',
      text=('La mamma vi raggiunge di corsa prima della partenza: «Aspettate! Non vorrete mica partire per Venezia senza un soldo in tasca? '
            'Tenete: mille monete a testa. E fatevi sentire ogni tanto!»'),
      outcome='La mamma vi mette in mano 1.000 monete a testa.',
      coins=1000, scope='shared', both_reward=True),
    # 7 dicembre 2026 (sera): «al rito di fusione a Pordenone Poggio ruba Triniton» (ponte con la quest di Triniton). Battute mie, dal
    # riassunto del documento e dal finale della Lega (il bracciale del vincitore degli Arkagames).
    E(p=5, k='npc', slug='rito-triniton', title='Il rito di fusione', npc='Prof. Arkamon', scope='shared',
      req=['Piacenza:gildbird', 'Civitavecchia:redkorg', 'ReggioCalabria:bluewing'],
      text=('Al laboratorio il Prof. Arkamon ha preparato tutto: Gildbird, Redkorg e Bluewing volteggiano sopra il cerchio del rito. «Ci siamo, '
            'ragazzi. Quando i tre frammenti si toccheranno, Triniton tornerà il Custode dell’Equilibrio.»'),
      outcome=('I tre frammenti si fondono in una luce accecante e prende forma Triniton… ma prima che il Professore possa avvicinarsi, dalla porta '
               'entra Poggio. Alza il polso con il bracciale del vincitore degli Arkagames e Triniton gli si lega in un lampo. «Grazie del lavoro, '
               'poracci. Ci vediamo alla Lega.» Poggio sparisce con Triniton, lasciando il Professore a bocca aperta.')),
]
NOTES['Pordenone'] = ['Apertura del gioco: case 1 e 2 e laboratorio 5 già nel gioco. La casa chiusa di Poggio non ha un pallino indicato. Non inserita.',
                      'La mamma (6 dicembre 2026, richiesta dell’utente) al pallino 9: 1.000 monete a ciascun giocatore, una volta sola.',
                      'Rito di fusione (5, 7 dicembre 2026): dopo i tre sigilli Poggio ruba Triniton. Battute mie, dal riassunto del documento.']
NOTES['Lega'] = ['9 dicembre 2026: la Lega è la mappa delle Sale della Lega (Lega_2), con i Superquattro in sequenza e il Campione facoltativo. Vedi NOTES[\'Lega_2\'].']
