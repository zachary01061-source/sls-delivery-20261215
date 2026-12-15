"""Compile classroom expressions and the question-to-passage links in the bank."""
import hashlib
import html
import json
import re
import unicodedata
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

public = Path(__file__).resolve().parents[1] / 'public'
out = public / 'paraphrases'
epoch = date(2026, 11, 23)


def read(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))


def clean(text):
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', '', str(text or ''))).replace('**', '').split())


def key(text):
    s = unicodedata.normalize('NFKC', text).casefold().strip().translate(str.maketrans(
        {'’': "'", '‘': "'", '“': '"', '”': '"', '‐': '-', '‑': '-', '\u00ad': '', '\u200b': ''}))
    if len(s) > 2 and s[0] == s[-1] and s[0] in ('"', "'"):
        s = s[1:-1].strip()
    s = re.sub(r'\s*\.{2,}\s*', ' … ', s)
    s = re.sub(r'\b(?:s\.b\.?|sb\.?|somebody|someone)\b\.?', 'somebody', s)
    s = re.sub(r'\b(?:s\.th\.?|sth\.?|something)\b\.?', 'something', s)
    # Keep decimals, internal apostrophes, hyphens, abbreviations, and question marks.
    return ' '.join(re.sub(r'(?<=[a-z]{2})\.$', '', s).split())


def pairkey(left, right):
    return tuple(sorted((key(left), key(right))))


def old_id(left, right):
    return hashlib.sha256((left.casefold()+'\0'+right.casefold()).encode()).hexdigest()[:16]


def repaired(source, number, left, right):
    if source == '0fd44122-4d9d-414d-b5ff-714a015de790' and str(number) == '40' and left == 'Data could be collected' and right.startswith('一、第 40 题答案对应的关键原文'):
        assert right.endswith('Data could be collected all the sounds were recorded')
        return 'all the sounds were recorded'
    if source == '743dce51-be27-4911-99e7-244cd53e8de3' and str(number) == '12' and (left.casefold(), right.casefold()) == ('run', 'organized4'):
        return 'organized'
    return right


def add_ref(row, source, number, left, right):
    ref = [source, number]
    if (left, right) != (row['left'], row['right']):
        ref.extend((left, right))
    if ref not in row['refs']:
        row['refs'].append(ref)


old_table = read(out/'table.json') if (out/'table.json').exists() else {}
prior_ids = {r['id'] for r in old_table.get('rows', [])} if old_table.get('version') == 2 else set()
prior_context = {pairkey(r['left'], r['right']): r['id']
                 for r in [*old_table.get('archived', []), *old_table.get('rows', [])]
                 if not r.get('course')}
sources, course_groups, pairs, aliases = {}, {}, {}, {}
course_lookup = defaultdict(list)
context_rows = []
legacy = {'course': set(), 'context': set()}

for meta in read(public/'reading/catalog.json'):
    path = public / meta.get('file', '').lstrip('/')
    if not meta.get('file', '').startswith('/reading/data/') or not path.is_file():
        continue
    doc = read(path)
    source = meta['id']
    questions = (q for g in doc.get('groups', []) for q in g.get('questions', []))
    for ordinal, q in enumerate(questions, 1):
        number = q.get('sourceSlot') or q.get('sourceNumber') or ordinal
        raw = [(clean(p.get('question')), clean(p.get('article'))) for p in q.get('keywordPairs', [])]
        raw = [(a, b) for a, b in raw if a and b and a.casefold() != b.casefold()]
        if not raw:
            continue
        sources[source] = meta.get('title') or doc['title']
        if not source.startswith('synonym-'):
            for left, right in raw:
                ident = old_id(left, right)
                legacy['context'].add(ident)
                context_rows.append((source, number, left, repaired(source, number, left, right), ident))
            continue
        # One explicit textbook sense and all alternatives supplied for that sense.
        prompt = clean(q['prompt'])
        left = raw[0][0]
        sense = prompt[len(left):].strip()
        if sense.startswith('（') and sense.endswith('）'):
            sense = sense[1:-1].strip()
        alternatives = []
        for _, article in raw:
            for term in re.split(r'\s+/\s+', article):
                if key(term) not in {key(t) for t in alternatives}:
                    alternatives.append(term)
        shown = ' / '.join(alternatives)
        groupkey = (tuple(sorted({key(left), *(key(t) for t in alternatives)})), sense)
        row = course_groups.setdefault(groupkey, {'id': old_id(left, raw[0][1]), 'left': left, 'right': shown,
                                                  'course': True, 'sense': sense, 'refs': [], '_ids': set()})
        add_ref(row, source, number, left, shown)
        variants = [*(b for _, b in raw), *map(clean, q.get('answers', [])), *alternatives]
        for term in variants:
            ident = old_id(left, term)
            legacy['course'].add(ident)
            row['_ids'].add(ident)
            k = pairkey(left, term)
            if all(x is not row for x in course_lookup[k]):
                course_lookup[k].append(row)

for source, number, left, right, ident in context_rows:
    k = pairkey(left, right)
    matches = course_lookup.get(k, [])
    if len(matches) == 1:
        row = matches[0]
    else:
        row = pairs.setdefault(k, {'id': prior_context.get(k, ident), 'left': left, 'right': right, 'refs': [], '_ids': set()})
    row['_ids'].add(ident)
    add_ref(row, source, number, left, right)

rows = [*course_groups.values(), *pairs.values()]
for row in rows:
    ids = row.pop('_ids')
    existing = sorted(ids & prior_ids)
    if existing and row['id'] not in existing:
        row['id'] = existing[0]
    for alias in sorted(ids - {row['id']}):
        assert alias not in aliases or aliases[alias] == row['id'], (alias, row)
        aliases[alias] = row['id']
row_ids = {r['id'] for r in rows}
assert len(row_ids) == len(rows) and not row_ids.intersection(aliases)
# A corrected question can lose the only citation for a pair. Keep its text
# readable in saved attempts, while omitting it from the library and new weeks.
archive = [r for r in [*old_table.get('archived', []), *old_table.get('rows', [])]
           if r['id'] not in row_ids and r['id'] not in aliases]
historical_ids = row_ids | {r['id'] for r in archive}
for old, target in old_table.get('aliases', {}).items():
    if old not in row_ids and old not in aliases:
        final = aliases.get(target, target)
        if final in historical_ids:
            aliases[old] = final
assert len(historical_ids) == len(row_ids) + len(archive)
rows.sort(key=lambda r: (not r.get('course'), key(r['left']), key(r['right'])))
order = lambda ids: sorted(ids, key=lambda s: hashlib.sha256(s.encode()).hexdigest())
weekly = {k: order(r['id'] for r in rows if bool(r.get('course')) == is_course)
          for k, is_course in [('course', True), ('context', False)]}
# Freeze already published assignments before applying a new expression pool. Original
# IDs are retained in submitted records and in drafts made by previous versions.
prior = read(out/'weekly-ids.json') if (out/'weekly-ids.json').exists() else {
    'course': order(legacy['course']), 'context': order(legacy['context'] - legacy['course'])}
published = prior.get('published', {}).copy()
today = datetime.now(timezone(timedelta(hours=8))).date()
for i in range(max(0, (today - epoch).days // 7 + 1)):
    week = (epoch + timedelta(weeks=i)).isoformat()
    if week not in published:
        published[week] = [prior[k][(i * count + n) % len(prior[k])]
                          for k, count in [('course', 8), ('context', 4)] for n in range(min(count, len(prior[k])))]
    assert all(aliases.get(uid, uid) in historical_ids for uid in published[week])
weekly.update({'published': published, 'aliases': aliases})
write(out/'table.json', {'version': 2, 'sources': sources, 'rows': rows, 'archived': archive, 'aliases': aliases})
write(out/'weekly-ids.json', weekly)
print(len(rows), 'expression groups,',len(course_groups),'classroom senses,',len(aliases),'historical aliases,',len(sources),'sources')
