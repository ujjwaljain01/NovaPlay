export const MOBILE_BOTTOM_NAV_IDS = [
	'home',
	'videos',
	'create',
	'tweets',
	'subscriptions',
] as const;

export const MOBILE_DRAWER_EXCLUDED_SECTION_IDS = new Set(['main', 'create']);

/**
 * Selects the ordered primary thumb-zone destinations from navigation sections.
 */
export function getMobileBottomNavItems<T extends { id: string }>(
	sections: readonly { items: readonly T[] }[],
): T[] {
	const itemsById = new Map<string, T>();
	for (const section of sections) {
		for (const item of section.items) {
			if (!itemsById.has(item.id)) {
				itemsById.set(item.id, item);
			}
		}
	}

	return MOBILE_BOTTOM_NAV_IDS.map((id) => itemsById.get(id)).filter(
		(item): item is T => item !== undefined,
	);
}

/**
 * Filters out primary bottom-navigation sections from the mobile overflow drawer
 * so high-frequency destinations are not duplicated across both surfaces.
 */
export function getMobileDrawerSections<T extends { id: string }>(
	sections: readonly T[],
): T[] {
	return sections.filter(
		(section) => !MOBILE_DRAWER_EXCLUDED_SECTION_IDS.has(section.id),
	);
}
