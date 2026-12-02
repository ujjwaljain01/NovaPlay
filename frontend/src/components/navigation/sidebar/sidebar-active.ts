function normalizePathname(pathname: string): string {
	const trimmed = pathname.replace(/\/+$/, '');
	return trimmed === '' ? '/' : trimmed;
}

/**
 * Determines whether a sidebar navigation item should render as active,
 * suppressing prefix matches on explicitly excluded child paths.
 */
export function isSidebarItemActive(
	pathname: string,
	href: string,
	options?: {
		end?: boolean;
		excludePaths?: readonly string[];
	},
): boolean {
	const currentPath = normalizePathname(pathname).toLowerCase();
	const targetPath = normalizePathname(href).toLowerCase();

	const isMatched = options?.end
		? currentPath === targetPath
		: currentPath === targetPath ||
			(targetPath !== '/' && currentPath.startsWith(`${targetPath}/`));

	if (!isMatched) {
		return false;
	}

	if (!options?.excludePaths?.length) {
		return true;
	}

	return !options.excludePaths.some((excludePath) => {
		const excluded = normalizePathname(excludePath).toLowerCase();
		return currentPath === excluded || currentPath.startsWith(`${excluded}/`);
	});
}
