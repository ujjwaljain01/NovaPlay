import { WarningCircleIcon } from '@/components/icons';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';

export function OfflineBanner() {
	const { isOnline } = useNetworkStatus();

	if (isOnline) {
		return null;
	}

	return (
		<div
			role="status"
			aria-live="polite"
			className="flex w-full items-center gap-2.5 border-b border-[var(--warning)]/40 bg-[var(--warning)]/12 px-4 py-2 text-xs font-medium text-[var(--foreground)] sm:text-sm lg:px-6"
		>
			<WarningCircleIcon
				size={18}
				weight="fill"
				className="shrink-0 text-[var(--warning)]"
				aria-hidden="true"
			/>
			<p className="min-w-0 leading-snug">
				You&apos;re offline. Changes can&apos;t be saved until your connection returns.
			</p>
		</div>
	);
}
