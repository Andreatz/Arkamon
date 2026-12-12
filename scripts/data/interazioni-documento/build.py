# -*- coding: utf-8 -*-
"""Genera i contenuti del documento INTERAZIONI.pdf (1° dicembre 2026) per il gioco.

    python3 scripts/data/interazioni-documento/build.py          # scrive src/interactions/documentInteractions.json
    python3 scripts/data/interazioni-documento/build.py --check  # verifica senza scrivere

La schedatura è in spec.py, con i numeri dei pallini delle foto «Interazioni».
"""
import json, re, sys, collections
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE))
from spec import R, NOTES, REMOVED_IDS
import redistribute
# 8 dicembre 2026 (richiesta dell'utente): cespugli vicino all'ingresso, allenatori in ordine di forza verso l'uscita.
redistribute.apply(R, NOTES)
import portraits as P
from maps import all_maps
import openpyxl

MAPS = all_maps()
# Fusioni «(luce)» per la gara del Prof (Axolux 130 è la specie di partenza, non una Fusione).
DB = ROOT / 'data-source/Database.xlsx'
wb = openpyxl.load_workbook(DB, data_only=True)
species = {int(r[0]): r[1] for r in wb['Pokemon_Base'].iter_rows(min_row=2, values_only=True) if r[0]}
FUSIONS = sorted(i for i, name in species.items() if '(luce)' in str(name))
trainers = {}
for r in wb['Allenatori_NPC'].iter_rows(min_row=2, values_only=True):
    if r[0] is None: continue
    team = [f'{species.get(int(r[i]), "?") if r[i] else "starter scartato"} Lv {int(r[i+1])}' for i in range(4, 16, 2) if r[i+1]] if any(r[4:16]) else []
    # Stessa correzione del nome di import-database.py (CORREZIONI['nome_allenatore']): il Superquattro 333 è FedeAsc.
    trainers[int(r[0])] = {'nome': {333: 'FedeAsc'}.get(int(r[0]), r[1]), 'tipo': r[2], 'luogo': r[3], 'team': team}

PLACE = {'Percorso_13': 'Percorso 13', 'Percorso_14': 'Percorso 14', 'Percorso_15': 'Percorso 15 · Parte 1',
         'Via_Vittoria_3': 'Percorso 15 · Parte 2', 'ReggioCalabria': 'Reggio Calabria', 'Nascondiglio_Team_Towers': 'Etna · Nascondiglio del Team Towers'}
def place(m): return PLACE.get(m, m.replace('_', ' '))
ORDER = ['Venezia', 'Percorso_1', 'Piacenza', 'Percorso_2', 'Milano', 'Percorso_3', 'Percorso_4', 'Percorso_6', 'Torino', 'Percorso_5', 'Grosseto',
         'Civitavecchia', 'Percorso_7', 'Cagliari', 'Percorso_8', 'Leggendario_Percorso_12', 'Palermo', 'Percorso_9', 'ReggioCalabria', 'Nascondiglio_Team_Towers', 'Percorso_10',
         'Foggia', 'Percorso_11', 'Percorso_12', 'Napoli', 'Percorso_13', 'Percorso_14', 'Pescara', 'Percorso_15', 'Via_Vittoria_3', 'Roma', 'Pordenone', 'Lega']
RISVEGLIO = 'doc-nascondiglio-team-towers-risveglio'
# 7 dicembre 2026 (sera): le prove dei tre sigilli di Triniton si aprono con la telefonata del Prof. dopo l'Abbonamento.
CHIAMATA_SIGILLI = 'doc-nascondiglio-team-towers-chiamata-sigilli'

def mslug(m): return m.lower().replace('_', '-')
def iid(m, s): return f'doc-{mslug(m)}-{s}'
def req_id(m, r):
    # «Luogo:slug» richiede un'interazione di un altro luogo (7 dicembre 2026, epilogo dell'Etna).
    if r == '@risveglio': return RISVEGLIO
    if ':' in r: other, slug = r.split(':', 1); return iid(other, slug)
    return iid(m, r)

def node(m, p):
    labels = MAPS[m]['labels']
    if p not in labels: raise SystemExit(f'{m}: pallino {p} inesistente')
    return labels[p]

def join(*parts): return '\n\n'.join(x for x in parts if x)

out = []
required = set()
for m, entries in R.items():
    for e in entries:
        for r in e.get('req', []): required.add(req_id(m, r))
for k in ('riddle',):
    pass

seen = set()
portrait_of = {}  # id dell'interazione -> ritratto dell'NPC
npc_without_image = collections.OrderedDict()
for m, entries in R.items():
    for e in entries:
        k = e['k']; slug = e['slug']
        _id = iid(m, slug)
        if _id in seen:
            _id = iid(m, f"{slug}-{e['p']}")
        if _id in seen: raise SystemExit('dup ' + _id)
        seen.add(_id)
        e['_id'] = _id
        d = {'id': _id, 'mapId': m, 'nodeId': node(m, e['p']), 'title': e['title'], 'dialogue': '', 'scope': e.get('scope', 'player'),
             'enabled': True, 'repeatable': False,
             'requirements': {'gymIds': list(e.get('req_gyms', [])), 'minLevel': 0, 'minCoins': 0, 'items': {}, 'completedInteractions': []},
             'cost': {'coins': 0, 'items': {}}, 'reward': {'coins': 0, 'items': {}}, 'action': {'kind': 'dialogue'}}
        reqs = [req_id(m, r) for r in e.get('req', [])]
        if k == 'riddle': reqs.append(CHIAMATA_SIGILLI)
        d['requirements']['completedInteractions'] = reqs
        text, outcome = e.get('text', ''), e.get('outcome', '')
        if e.get('locked'):
            text, outcome = e['locked'], join(text, outcome)
        d['dialogue'] = text
        if outcome: d['outcome'] = outcome
        if e.get('with_other'): d['requirements']['withOtherPlayer'] = True
        if e.get('player'): d['requirements']['playerId'] = e['player']
        if e.get('both_reward'): d['rewardBothPlayers'] = True
        if e.get('req_items'): d['requirements']['items'] = dict(e['req_items'])
        if e.get('min_gyms'): d['requirements']['minGyms'] = e['min_gyms']
        if k in ('trainer', 'gym'):
            d['action'] = {'kind': 'trainer', 'trainerId': e['tid']}
            if e.get('coins'): d['action']['coins'] = dict(e['coins'])
        elif k == 'item':
            d['scope'] = 'shared'; d['reward']['items'] = dict(e['items'])
            d['dialogue'] = 'Qualcosa luccica a terra: lo prende chi arriva per primo.'
            names = e['title'].split(': ', 1)[1]
            d['outcome'] = f'Raccogli: {names}.'
        elif k == 'shop':
            d['action'] = {'kind': 'shop'}; d['repeatable'] = True
            d['dialogue'] = 'Arkamarket: pozioni, Sacchettini e strumenti da usare solo in battaglia.'
        elif k in ('safari', 'bush'):
            d['action'] = {'kind': 'bush', 'bush': e['bush']}
            if k == 'safari' and e.get('gym'): d['requirements']['gymIds'] = [e['gym']]
            if k == 'safari': d['dialogue'] = e['text'] if e.get('gym') else 'Nel Safari di Pescara si cattura dopo la sfida dell’Arena.'
        elif k == 'news':
            d['cost']['coins'] = 200
        elif k in ('vendor', 'scam'):
            d['cost']['coins'] = e['price']
            if e.get('items'): d['reward']['items'] = dict(e['items']); d['outcome'] = e.get('bought', 'Compri un Profumo speciale.')
        elif k == 'event':
            d['trigger'] = 'arrival'
            if e.get('both'): d['arrivalNeedsBothPlayers'] = True
            if e.get('reward'): d['reward']['items'] = dict(e['reward'])
        elif k == 'hold':
            d['action'] = {'kind': 'hold', 'turns': e['turns']}
        elif k == 'concert':
            d['action'] = {'kind': 'hold', 'turns': e['turns']}; d['reward']['items'] = dict(e['reward'])
        elif k == 'flyer':
            # 7 dicembre 2026 (richiesta dell'utente): la prova «Affare o Fuffa?» si gioca fuori dal gioco; il riquadro ha solo
            # «Successo» e «Fallimento». La ricevuta va al primo giocatore che arriva: il pallino si chiude per entrambi.
            d['action'] = {'kind': 'manual', 'successText': e['outcome'],
                           'failureText': 'Il cittadino non si fida e rifiuta il volantino, che resta a te.'}
            d['cost']['items'] = {'volantino': 1}; d['reward']['items'] = {'volantino-consegnato': 1}
            d['scope'] = 'shared'; d['dialogue'] = 'Affare o Fuffa?'; d.pop('outcome', None)
        elif k == 'flyer_start':
            d['reward']['items'] = {'volantino': 5}
        elif k == 'bike_reward':
            d['cost']['items'] = {'volantino-consegnato': 5}; d['reward']['items'] = {e['item']: 1}
            d['dialogue'] = 'Consegna le 5 ricevute dei volantini e ritira il mezzo gratis.'
        elif k == 'legendary':
            # 8 dicembre 2026: Voider e Oniros nei luoghi leggendari dei Percorsi 3 e 11, catturabili.
            d['action'] = {'kind': 'encounter', 'speciesId': e['species'], 'level': e['level']}
        elif k == 'dragon':
            # 7 dicembre 2026: Draghi Leggendari dell'Etna, da sconfiggere senza cattura.
            d['action'] = {'kind': 'encounter', 'speciesId': e['species'], 'level': e['level'], 'noCapture': True}
        elif k == 'travel':
            to_map, to_p = e['to']
            d['action'] = {'kind': 'travel', 'mapId': to_map, 'nodeId': node(to_map, to_p)}; d['cost']['coins'] = e['price']
            if e.get('ticket'): d['action']['ticket'] = e['ticket']
        elif k in ('npc', 'place', 'riddle'):
            if e.get('cost_items'): d['cost']['items'] = dict(e['cost_items'])
            if e.get('coins'): d['reward']['coins'] = e['coins']
        # 1° dicembre 2026: meccanismi mancanti del documento.
        elif k == 'duel':
            r = e.get('rewards', {})
            d['action'] = {'kind': 'duel', 'rewards': {role: {'coins': 0, 'items': dict(r.get(role, {}))} for role in ('winner', 'loser', 'challenger', 'opponent')}}
        elif k == 'recap':
            d['action'] = {'kind': 'recap'}; d['repeatable'] = True
        elif k == 'capture_event':
            d['trigger'] = 'capture'; d['captureSpecies'] = FUSIONS; d['reward']['coins'] = e['coins']
        elif k == 'victory_event':
            d['trigger'] = 'victory'
            d['action'] = {'kind': 'penalty', 'loss': {'coins': 0, 'coinsPercent': 0, 'items': dict(e['loss'])}}
        else:
            raise SystemExit('kind? ' + k)
        if e.get('reward') and k in ('place', 'victory_event'): d['reward']['items'] = dict(e['reward'])
        # Battute ripetibili: solo dialoghi senza premi, costi o tappe successive.
        if k in ('npc', 'place') and e.get('repeatable') and _id not in required and not e.get('reward') and d['scope'] == 'player':
            d['repeatable'] = True
        out.append(d)
        npc = e.get('npc')
        if npc in P.NPC: portrait_of[_id] = P.NPC[npc]
        elif npc: npc_without_image.setdefault(npc, []).append(f'{place(m)} {e["p"]}')

for d in out:
    for r in d['requirements']['completedInteractions']:
        assert r in seen or r == RISVEGLIO, r
    assert len(d['dialogue']) <= 4000 and len(d.get('outcome', '')) <= 4000, d['id']
    assert len(d['title']) <= 120

check = '--check' in sys.argv
text = json.dumps(out, ensure_ascii=False, indent=1) + '\n'
target = ROOT / 'src/interactions/documentInteractions.json'
# Le voci cambiate rispetto a una revisione precedente si aggiornano nei cataloghi salvati soltanto se la regia
# non le ha modificate; le voci tolte (REMOVED_IDS di spec.py) si tolgono alla stessa condizione. Il confronto
# usa le copie delle revisioni pubblicate: revision-2.json, revision-3.json, revision-4.json, revision-6.json, revision-10.json, revision-11.json, revision-12.json, revision-13.json, revision-14.json, revision-15.json, revision-16.json, revision-17.json e revision-18.json.
current = {d['id']: d for d in out}
updates, removals = [], []
for name in ('revision-2.json', 'revision-3.json', 'revision-4.json', 'revision-6.json', 'revision-10.json', 'revision-11.json', 'revision-12.json', 'revision-13.json', 'revision-14.json', 'revision-15.json', 'revision-16.json', 'revision-17.json', 'revision-18.json'):
    for before in json.loads((HERE / name).read_text()):
        if before['id'] in current:
            if before != current[before['id']] and all(u['before'] != before for u in updates):
                updates.append({'before': before, 'after': current[before['id']]})
        elif before['id'] in REMOVED_IDS:
            if before not in removals: removals.append(before)
        else:
            raise SystemExit(f'voce {before["id"]} scomparsa senza essere in REMOVED_IDS')
if REMOVED_IDS & set(current): raise SystemExit('voci in REMOVED_IDS ancora presenti: ' + ', '.join(sorted(REMOVED_IDS & set(current))))
changes_text = json.dumps({'updates': updates, 'removals': removals}, ensure_ascii=False, indent=1) + '\n'
changes_target = ROOT / 'src/interactions/documentUpdates.json'
if check:
    if not target.exists() or target.read_text() != text or not changes_target.exists() or changes_target.read_text() != changes_text:
        raise SystemExit('documentInteractions.json o documentUpdates.json non aggiornati: rilancia lo script.')
else:
    target.write_text(text); changes_target.write_text(changes_text)
print('aggiornate:', sorted({u['after']['id'] for u in updates}))
print('tolte:', sorted({r['id'] for r in removals}))
# Ritratti degli NPC (4 dicembre 2026): per interazione e per allenatore del Database.
missing_files = sorted(set(P.NPC.values()) - set(P.FILES))
if missing_files: raise SystemExit('ritratti senza file: ' + ', '.join(missing_files))
by_trainer = {}
for d in out:
    if d['action']['kind'] == 'trainer' and d['id'] in portrait_of: by_trainer.setdefault(str(d['action']['trainerId']), portrait_of[d['id']])
for tid, t in trainers.items():
    if t['nome'] in P.TRAINERS: by_trainer.setdefault(str(tid), P.TRAINERS[t['nome']])
portraits_text = json.dumps({'busts': sorted(set(P.BUSTS.values())), 'interactions': dict(sorted(portrait_of.items())), 'trainers': dict(sorted(by_trainer.items(), key=lambda x: int(x[0])))},
                            ensure_ascii=False, indent=1) + '\n'
portraits_target = ROOT / 'src/data/npcPortraits.json'
if check:
    if not portraits_target.exists() or portraits_target.read_text() != portraits_text: raise SystemExit('npcPortraits.json non aggiornato: rilancia lo script.')
else:
    portraits_target.write_text(portraits_text)
print('NPC senza immagine:', '; '.join(f'{k} ({", ".join(v)})' for k, v in npc_without_image.items()))
print('allenatori del Database senza ritratto:', ', '.join(f'{tid} {t["nome"]}' for tid, t in trainers.items() if str(tid) not in by_trainer))
counts = collections.Counter(d['action']['kind'] for d in out)
print(len(out), dict(counts))
