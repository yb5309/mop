"""Build plain-text tooltip data from ItemSparse CSVs and cached zhCN MoP tooltips.
Usage: python3 tools/macos/item_details.py tmp/items54-cn.csv tmp/items-cn.csv tmp/itemtips
Cache files are <id>.json (dataEnv=15, locale=4). One per effect item name
suffices when difficulties share the same spell and scaling coefficients.
"""
import csv
import html
import json
import re
import sys
from pathlib import Path

db = json.loads(Path('assets/database/db.json').read_text())
items = {i['id']: i for i in db['items']}
points = {r['ilvl']: r['randPropPoints'] for r in db['itemEffectRandPropPoints']}
details = {}
for csv_path in sys.argv[1:-1]:
    with open(csv_path) as source:
        for row in csv.DictReader(source):
            key = int(row['ID'])
            if key in items:
                details[key] = [int(row[field]) for field in ('Bonding', 'MaxDurability', 'RequiredLevel', 'SellPrice')]

tips = {}
for path in sorted(Path(sys.argv[-1]).glob('*.json')):
    key = int(path.stem)
    tip = json.loads(path.read_text())['tooltip']
    price = sum({'gold': 10000, 'silver': 100, 'copper': 1}[coin] * int(value)
                for coin, value in re.findall(r'money(\w+)">(\d+)', tip))
    if price:
        details[key][3] = price
    lines = re.findall(r'<!--useText:0:\d+-->(.*?)<!--useText:\d+-->', tip, re.S)
    if lines:
        tips[items[key]['name']] = (int(re.search(r'<!--ilvl-->(\d+)', tip)[1]), lines)

def render(text, level, original):
    def scale(match):
        if original == level or level not in points:
            return match[2]
        return str(round(points[level] * float(match[1])))
    text = re.sub(r'<!--pts\d+:\d+:\d+:\d+:([\d.]+)-->([\d,]+)', scale, text)
    text = html.unescape(re.sub('<[^>]+>', '', text)).replace('\u200b', '').strip()
    text = re.sub(r'\((\d+) / (10|100)\)', lambda m: f'{int(m[1])/int(m[2]):g}', text)
    text = re.sub(r'\((\d+) \* (\d+)\)', lambda m: str(int(m[1])*int(m[2])), text)
    return re.sub(r'^(使用|装备)[:：]\s*', r'\1：', text)

effects = {}
for key, item in items.items():
    if item['name'] in tips and (item.get('itemEffects') or item.get('type') == 12):
        original, lines = tips[item['name']]
        effects[key] = {step: [render(line, opt['ilvl'], original) for line in lines]
                        for step, opt in item['scalingOptions'].items()}
    if item.get('type') == 12:
        assert effects.get(key) or item['scalingOptions']['0'].get('stats'), key
assert len(details) == len(items)
Path('assets/locales/zh/details.json').write_text(json.dumps(
    dict(items=details, effects=effects), ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(details), 'items,', len(effects), 'with effects')
