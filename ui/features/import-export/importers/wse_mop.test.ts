import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { Class } from '@generated/proto/common';
import { Database } from '@sim/proto/database';
import type { Gear } from '@sim/proto/gear';
import type { IndividualSimHost } from '@sim/sim_host';
vi.hoisted(() => {
	globalThis.fetch = vi.fn(async () => {
		throw Error('offline');
	});
});
import { ADDON_IMPORTER } from './addon';

it('imports Mists WSE upgrades, gems, reforges, enchant and tinker offline', async () => {
	globalThis.fetch = vi.fn(async () => new Response(readFileSync('assets/database/db.json', 'utf8')));
	const db = await Database.get();
	const setGear = vi.fn<(gear: Gear) => void>();
	const host = {
		sim: { db },
		player: { getClass: () => Class.ClassPaladin, setGear, setRace: vi.fn(), setGlyphs: vi.fn(), setProfessions: vi.fn() },
	} as unknown as IndividualSimHost<any>;
	const items = [
		{ id: 99379, gems: [95346, 76671], upgrade_step: 2 },
		{ id: 104517, gems: [], reforging: 138, upgrade_step: 2 },
		{ id: 105413, enchant: 4432, gems: [76671, 76576], tinker: 4898, upgrade_step: 2 },
	];
	await ADDON_IMPORTER.onImport(
		host,
		JSON.stringify({
			version: 'v3.2.22',
			class: 'paladin',
			flavor: 'mists',
			gear: { items },
			race: 'human',
			professions: [{ name: 'engineering', level: 600 }],
			glyphs: { major: [], minor: [] },
		}),
	);
	const gear = setGear.mock.calls[0][0].asSpec();
	for (const { upgrade_step, gems, ...item } of items) {
		const result = gear.items.find(i => i.id === item.id);
		expect(result).toMatchObject({ ...item, upgradeStep: upgrade_step });
		// The gear model also reserves a socket for Blacksmithing.
		expect(result?.gems.filter(Boolean)).toEqual(gems);
	}
});
