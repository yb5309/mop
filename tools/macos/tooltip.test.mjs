import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const read = file => readFileSync(file, 'utf8');
const db = JSON.parse(read('assets/database/db.json'));
const sets = JSON.parse(read('assets/locales/zh/sets.json'));
for (const item of db.items.filter(item => item.setId)) {
	const [, parts, bonuses] = sets[item.setId];
	assert.ok(
		parts.some(([, ids]) => ids.includes(item.id)),
		item.name,
	);
	assert.ok(bonuses.length && bonuses.every(([n, text]) => n <= parts.length && text));
}
const window = new Window({ url: 'http://localhost/mop/warrior/fury/' });
const { document, location, MouseEvent } = window;
const fetch = path => ({ then: fn => fn({ json: () => JSON.parse(read(path.slice(5))) }) });
await eval(read('tools/macos/offline.js'));
const box = document.querySelector('[role=tooltip]');
function hover(query) {
	const el = document.createElement('a');
	el.dataset.wowhead = query;
	document.body.append(el);
	el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
	assert.ok(!box.hidden);
	return box.textContent;
}
const bonusColor = count => [...box.children].find(el => el.textContent.startsWith('(' + count + ') 套装')).style.color;
const legs = 'item=87195&gems=76697&pcs=87195:85331:86672:87192';
assert.match(hover(legs), /回响之环战甲 \(4\/5\).*25%.*90秒/);
assert.equal(bonusColor(4), bonusColor(2));
assert.equal(box.querySelectorAll('img').length, 1);
const root = document.createElement('div');
root.className = 'ui-gear-picker';
document.body.append(root);
root.innerHTML = [87195, 85331].map(id => '<a class="ui-item-picker-icon" data-wowhead="item=' + id + '"></a>').join('');
assert.match(hover(legs), /回响之环战甲 \(2\/5\)/);
assert.notEqual(bonusColor(4), bonusColor(2));
root.remove();
assert.match(hover('item=99412&upgd=2&forg=139&pcs=99412:99418'), /574.*354 命中 → 354 精准.*531 命中.*上古屠夫战甲 \(2\/5\).*巨人打击.*死亡裁决/);
assert.match(hover('item=84344&pcs=84344'), /角斗士的荣耀 \(1\/2\)/);
assert.doesNotMatch(hover('item=105642'), /套装/);
assert.match(
	hover('item=105479&upgd=2&forg=153'),
	/580.*升级等级2\/2.*拾取后绑定.*双手剑.*26,125 - 39,188伤害速度 3.60.*每秒伤害9,071.*28,146 - 42,220.*耐久：120.*需要等级 90.*售价：846323/,
);
assert.match(hover('item=99387&upgd=2'), /574.*6770护甲.*6913护甲.*2,290 力量.*耐久：165.*职业：圣骑士.*售价：458247/);
assert.match(hover('item=105609&upgd=2'), /580.*装备唯一.*精神提高9%.*15124点力量.*20秒.*15%.*115秒.*售价：253983/);
assert.match(hover('item=105609&upgd=0'), /572.*14039点力量/);
assert.match(hover('item=105491&upgd=2'), /冷却恢复速度提高50%.*15124点力量/);
const details = JSON.parse(read('assets/locales/zh/details.json'));
for (const item of db.items.filter(i => i.type === 12)) {
	for (const [step, level] of Object.entries(item.scalingOptions)) {
		assert.ok(details.effects[item.id]?.[step]?.some(Boolean) || Object.values(level.stats || {}).some(Boolean), item.name + ' ' + step);
	}
}
console.log('PASS', Object.keys(sets).length, 'sets');
