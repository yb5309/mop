// Desktop replacement for Wowhead. Only render text and local icons.
(async () => {
	if (location.pathname === '/mop/') return;
	const [db, zh, sets, details] = await Promise.all(
		['database/db.json', 'locales/zh/gear.json', 'locales/zh/sets.json', 'locales/zh/details.json'].map(file =>
			fetch('/mop/assets/' + file).then(r => r.json()),
		),
	);
	const items = new Map([...db.itemIcons, ...db.items, ...db.gems].map(i => [i.id, i]));
	const spells = new Map(db.spellIcons.map(i => [i.id, i.name]));
	for (const e of db.enchants) if (e.spellId) spells.set(e.spellId, zh.enchants[e.effectId]);
	const stats =
		'力量 敏捷 耐力 智力 精神 命中 暴击 急速 精准 躲闪 招架 精通 攻击强度 远程攻击强度 法术强度 PvP韧性 PvP强度 护甲 额外护甲 生命值 法力值'.split(' ');
	const slots = ' 头部 颈部 肩部 背部 胸部 手腕 手 腰部 腿部 脚 手指 饰品 武器 远程'.split(' ');
	const armor = ' 布甲 皮甲 锁甲 板甲'.split(' ');
	const classes = ' 战士 圣骑士 猎人 潜行者 牧师 死亡骑士 萨满祭司 法师 术士 武僧 德鲁伊'.split(' ');
	const quality = ['#999', '#fff', '#1eff00', '#008aff', '#b348ff', '#ff8000', '#e6cc80', '#00ccff'];
	const sockets = ' 多彩 红色 蓝色 黄色 绿色 橙色 紫色 棱彩 齿轮 煞染'.split(' ');
	const matches = [[], [1], [2, 6, 7, 8], [3, 5, 7, 8], [4, 5, 6, 8], [], [], [], [2, 3, 4, 5, 6, 7, 8], [9], [10]];
	const green = '#1eff00',
		gold = '#ffd100',
		gray = '#aaa';
	const box = document.createElement('div');
	box.setAttribute('role', 'tooltip');
	box.style.cssText =
		'position:fixed;pointer-events:none;z-index:2147483647;color:white;background:rgba(5,9,29,.96);border:2px solid #96969c;border-radius:3px;padding:6px 9px;font:13px/1.32 system-ui;box-shadow:inset 0 0 0 1px #252636,0 3px 14px #000b;text-shadow:1px 1px #000;width:max-content;max-width:min(322px,96vw);overflow-wrap:anywhere;transform-origin:top left';
	box.hidden = true;
	document.body.append(box);

	function row(text, color = '#fff', gap = 0) {
		const line = document.createElement('div');
		line.textContent = text;
		line.style.color = color;
		if (gap) line.style.marginTop = gap + 'px';
		box.append(line);
		return line;
	}

	function showSet(set, query) {
		const [name, parts, bonuses] = set;
		// Other slots may have changed since React last resolved this item's pcs.
		const icons = document.querySelectorAll('.ui-gear-picker .ui-item-picker-icon[data-wowhead]');
		const equipped = new Set(
			icons.length
				? Array.from(icons, el => Number(new URLSearchParams(el.dataset.wowhead).get('item')))
				: (query.get('pcs') || '').split(':').map(Number),
		);
		// Both PvP trinket positions accept the same IDs. Count each item once.
		const worn = parts.map(([, ids]) => {
			const id = ids.find(id => equipped.has(id));
			if (id) equipped.delete(id);
			return id;
		});
		const count = worn.filter(Boolean).length;
		row(name + ' (' + count + '/' + parts.length + ')', gold, 10);
		parts.forEach(([label], i) => {
			row(zh.items[worn[i]] || label, worn[i] ? '#ffff98' : gray).style.paddingLeft = '10px';
		});
		bonuses.forEach(([n, text], i) => row('(' + n + ') 套装：' + text, count >= n ? green : gray, i ? 2 : 9));
	}

	function statText(values) {
		return Object.entries(values || {})
			.filter(([k, v]) => stats[k] && v)
			.map(([k, v]) => '+' + number(v) + ' ' + stats[k])
			.join('，');
	}

	const hands = ['', '主手', '单手', '副手', '双手'];
	const weapons = ['', '斧', '匕首', '拳套', '锤', '副手物品', '长柄武器', '盾牌', '法杖', '剑'];
	const ranged = ['', '弓', '弩', '枪械', '', '投掷武器', '魔杖'];
	const bindings = ['', '拾取后绑定', '装备后绑定', '使用后绑定', '任务物品'];
	const classColors = ['', '#c79c6e', '#f58cba', '#abd473', '#fff569', '#fff', '#c41f3b', '#408fff', '#69ccf0', '#9482c9', '#00ff96', '#ff7d0a'];
	const number = n => Math.round(n).toLocaleString('en-US');

	function pair(left, right) {
		const line = row(left);
		line.style.cssText = 'display:flex;justify-content:space-between;gap:20px';
		const label = document.createElement('span');
		label.textContent = right;
		line.append(label);
		return line;
	}

	function weaponDamage(item, base, level) {
		if (!item.weaponSpeed || !level?.weaponDamageMax) return;
		const damage = v => number(v.weaponDamageMin) + ' - ' + number(v.weaponDamageMax);
		const dps = v => number((v.weaponDamageMin + v.weaponDamageMax) / (2 * item.weaponSpeed));
		// The original widget keeps the base damage even after an upgrade.
		const shown = level.ilvl >= base.ilvl ? base : level;
		pair(damage(shown) + '伤害', '速度 ' + item.weaponSpeed.toFixed(2));
		row('（每秒伤害' + dps(shown) + '）');
		if (shown.weaponDamageMax !== level.weaponDamageMax) row('升级后：' + damage(level) + '（每秒 ' + dps(level) + '）', '#9edaff');
	}

	function sellPrice(price) {
		const line = row('售价：', '#fff', 2);
		for (const [amount, unit, color] of [
			[Math.floor(price / 10000), '金', '#ffd057'],
			[Math.floor(price / 100) % 100, '银', '#dadce8'],
			[price % 100, '铜', '#e49361'],
		]) {
			if (!amount) continue;
			line.append(String(amount));
			const coin = document.createElement('span');
			coin.style.cssText =
				'display:inline-block;width:10px;height:10px;border-radius:50%;margin:0 5px 0 2px;box-shadow:inset 0 0 2px 1px #0009;background:radial-gradient(circle at 35% 30%,white,' +
				color +
				' 45%,#462309)';
			coin.setAttribute('aria-label', unit);
			line.append(coin);
		}
	}

	function equipment(item, q) {
		const options = item.scalingOptions;
		const base = options?.[0];
		const step = options?.[q.get('upgd')] ? Number(q.get('upgd')) : 0;
		const level = options?.[step];
		const [binding, durability, required, price] = details.items[item.id] || [];
		if (zh.tags[item.nameDescription]) row(zh.tags[item.nameDescription], green);
		if (level) row('物品等级：' + level.ilvl, gold);
		if (step >= 0 && options?.[1]) row('升级等级' + step + '/' + Math.max(...Object.keys(options)), gold);
		if (bindings[binding]) row(bindings[binding]);
		if (item.unique) row('装备唯一');
		if (slots[item.type])
			pair(
				hands[item.handType] || slots[item.type],
				weapons[item.weaponType] || ranged[item.rangedWeaponType] || armor[item.armorType] || '',
			).style.borderTop = '1px solid #ffffff26';
		const values = { ...(level?.stats || item.stats) };
		const suffix = db.randomSuffixes.find(s => s.id === Number(q.get('rand')));
		suffix?.stats.forEach((v, k) => {
			if (v) values[k] = Math.floor((v * level.randPropPoints) / 10000);
		});
		const forge = db.reforgeStats.find(r => r.id === Number(q.get('forg')));
		if (forge && values[forge.fromStat]) {
			const amount = Math.floor(values[forge.fromStat] * forge.multiplier);
			values[forge.fromStat] -= amount;
			values[forge.toStat] = (values[forge.toStat] || 0) + amount;
			row('重铸：' + amount + ' ' + stats[forge.fromStat] + ' → ' + amount + ' ' + stats[forge.toStat], green);
		}
		weaponDamage(item, base, level);
		if (values[17]) {
			const initial = step > 0 && base.stats?.[17];
			row((initial || values[17]) + '护甲');
			if (initial && initial !== values[17]) row('升级后：' + values[17] + '护甲', '#9edaff');
		}
		for (const [k, v] of Object.entries(values)) if (v && k !== '17' && stats[k]) row('+' + number(v) + ' ' + stats[k], k < 4 ? '#fff' : green);
		for (const id of (q.get('ench') || '').split(':')) if (zh.effects[id]) row(zh.effects[id], green);
		const colors = item.gemSockets || [];
		const gems =
			q
				.get('gems')
				?.split(':')
				.map(id => items.get(Number(id))) || [];
		for (let i = 0; i < Math.max(gems.length, colors.length + Number(q.has('sock'))); i++) {
			const gem = gems[i];
			const line = row(
				gem ? statText(gem.stats) || zh.items[gem.id] || gem.name : (sockets[colors[i]] || '棱彩') + '插槽',
				gem ? quality[gem.quality] : gray,
				i ? 0 : 8,
			);
			if (gem?.icon) {
				const img = document.createElement('img');
				img.src = '/mop/icons/art/' + gem.icon.toLowerCase().replaceAll(' ', '-') + '.jpg';
				img.style.cssText = 'display:inline-block;width:15px;height:15px;vertical-align:-2px;margin-right:5px';
				line.prepend(img);
			}
		}
		const bonus = statText(item.socketBonus);
		if (bonus) row('插槽加成：' + bonus, colors.every((c, i) => matches[c]?.includes(gems[i]?.color)) ? green : gray);
		if (durability) row('耐久：' + durability + ' / ' + durability, '#fff', 10);
		if (item.classAllowlist?.length) {
			const line = row('职业：');
			item.classAllowlist.forEach((id, index) => {
				const name = document.createElement('span');
				name.style.color = classColors[id];
				name.textContent = (index ? '、' : '') + classes[id];
				line.append(name);
			});
		}
		if (required > 0) row('需要等级 ' + required);
		for (const text of details.effects[item.id]?.[step] || []) row(text, green);
		if (sets[item.setId]) showSet(sets[item.setId], q);
		if (price > 0) sellPrice(price);
	}

	let last, width, height;
	function hide() {
		last = null;
		box.hidden = true;
	}
	document.addEventListener('mouseout', e => {
		if (!last?.contains(e.relatedTarget)) hide();
	});
	window.addEventListener('blur', hide);
	window.addEventListener('resize', hide);
	document.addEventListener('scroll', hide, true);
	document.addEventListener('mousemove', e => {
		const el = e.target.closest('[data-wowhead],a[href*="wowhead.com/"]');
		if (!el) return hide();
		if (el !== last) {
			hide();
			const q = new URLSearchParams(el.dataset.wowhead || el.href?.match(/(?:item|spell)=\d+/)?.[0]);
			const id = Number(q.get('item')),
				item = items.get(id);
			const title = zh.items[id] || item?.name || spells.get(Number(q.get('spell')));
			if (!title) return;
			last = el;
			box.replaceChildren();
			row(title, quality[item?.quality] || gold).style.fontSize = '14px';
			if (item) equipment(item, q);
			box.hidden = false;
			const scale = Math.min(1, (innerHeight - 12) / box.offsetHeight);
			box.style.transform = 'scale(' + scale + ')';
			width = box.offsetWidth * scale;
			height = box.offsetHeight * scale;
		}
		box.style.left = Math.max(4, e.clientX + width + 22 > innerWidth ? e.clientX - width - 16 : e.clientX + 16) + 'px';
		box.style.top = Math.max(4, Math.min(e.clientY + 12, innerHeight - height - 6)) + 'px';
	});
})();
