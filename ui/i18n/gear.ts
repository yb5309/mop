import i18n from './config';

type GearNames = {
	items: Record<number, string>;
	enchants: Record<number, string>;
	effects: Record<number, string>;
	tags: Record<string, string>;
};

// Language changes reload the page. Keep the ID lookups cheap even for bulk searches,
// and keep the original names intact for exports, set checks and upgrade pricing.
const names: GearNames | undefined = i18n.getResourceBundle(i18n.language, 'gear');

type NamedGear = { id: number; name: string } | { effectId: number; name: string };

export const gearName = (item: NamedGear): string => ('effectId' in item ? names?.enchants[item.effectId] : names?.items[item.id]) ?? item.name;

export const gearTag = (tag: string): string => names?.tags[tag] ?? tag;

export const enchantEffect = (effectId: number): string | undefined => names?.effects[effectId];

export const gearSearchText = (item: NamedGear): string => {
	const display = gearName(item);
	return display === item.name ? item.name : `${item.name} ${display}`;
};
