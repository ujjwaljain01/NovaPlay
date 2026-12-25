import * as React from 'react';
import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { CaretRightIcon, CheckIcon } from '@/components/icons';
import { useIsMobile } from '@/hooks/useIsMobile';
import { cn } from '@/lib/utils';

const MenuModalContext = React.createContext<{ isModal: boolean }>({
	isModal: false,
});

const ITEM_BASE_CLASS =
	"group/menu-modal-item relative flex w-full cursor-pointer items-center gap-2.5 rounded-[3px] px-3 py-2 text-left text-sm font-medium outline-hidden select-none transition-colors duration-100 motion-reduce:transition-none min-h-11 lg:min-h-9 [@media(pointer:coarse)]:min-h-11 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--ring)] data-[highlighted]:bg-[color-mix(in_srgb,var(--popover-foreground)_9%,transparent)] data-[highlighted]:text-[var(--popover-foreground)] focus:bg-[color-mix(in_srgb,var(--popover-foreground)_9%,transparent)] focus:text-[var(--popover-foreground)] active:bg-[color-mix(in_srgb,var(--popover-foreground)_14%,transparent)] data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

/**
 * Centralized, universal menu modal built on Base UI `Menu`.
 *
 * Replaces duplicated desktop `DropdownMenu` and mobile `BottomSheet` menu trees
 * with a single accessible primitive featuring:
 * - Dynamic origin-aware open/close animation anchored to `--transform-origin`
 *   (computed automatically from the trigger button and updated on collision flips)
 * - Full WAI-ARIA `menu` keyboard navigation (Arrow keys, Home/End, Escape,
 *   typeahead, and focus restoration to the trigger)
 * - Consistent touch targets (>= 44px on mobile/coarse pointers), safe-area
 *   collision clamping, and Light / Dark / Night theme token parity
 * - Reduced-motion safe opacity transitions
 */
function MenuModal({ modal, ...props }: MenuPrimitive.Root.Props) {
	const isMobile = useIsMobile();
	const resolvedModal = modal ?? isMobile;
	const contextValue = React.useMemo(
		() => ({ isModal: resolvedModal }),
		[resolvedModal],
	);

	return (
		<MenuModalContext.Provider value={contextValue}>
			<MenuPrimitive.Root
				data-slot="menu-modal"
				modal={resolvedModal}
				{...props}
			/>
		</MenuModalContext.Provider>
	);
}

function MenuModalPortal({ ...props }: MenuPrimitive.Portal.Props) {
	return <MenuPrimitive.Portal data-slot="menu-modal-portal" {...props} />;
}

function MenuModalTrigger({
	stopPropagation = false,
	onClick,
	...props
}: MenuPrimitive.Trigger.Props & {
	/**
	 * Stop pointer/click propagation when nested inside a clickable card
	 * (e.g., VideoCard).
	 */
	stopPropagation?: boolean;
}) {
	return (
		<MenuPrimitive.Trigger
			data-slot="menu-modal-trigger"
			onClick={(event) => {
				if (stopPropagation) {
					event.stopPropagation();
				}
				onClick?.(event);
			}}
			{...props}
		/>
	);
}

export interface MenuModalContentProps
	extends MenuPrimitive.Popup.Props,
		Pick<
			MenuPrimitive.Positioner.Props,
			| 'align'
			| 'alignOffset'
			| 'side'
			| 'sideOffset'
			| 'collisionPadding'
			| 'anchor'
		> {
	/**
	 * Renders a subtle translucent backdrop under the menu modal.
	 * Defaults to dimming lightly on narrow viewports while remaining a clean
	 * transparent click-catcher on desktop.
	 */
	showBackdrop?: boolean;
}

function MenuModalContent({
	align = 'end',
	alignOffset = 0,
	side = 'bottom',
	sideOffset = 6,
	collisionPadding = 12,
	anchor,
	showBackdrop,
	className,
	onClick,
	...props
}: MenuModalContentProps) {
	const { isModal } = React.useContext(MenuModalContext);
	const shouldRenderBackdrop = showBackdrop ?? isModal;

	return (
		<MenuPrimitive.Portal>
			{shouldRenderBackdrop && (
				<MenuPrimitive.Backdrop
					data-slot="menu-modal-backdrop"
					className="fixed inset-0 z-[100] bg-black/30"
					onClick={(event) => event.stopPropagation()}
				/>
			)}
			<MenuPrimitive.Positioner
				data-slot="menu-modal-positioner"
				className="isolate z-[101] outline-none"
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				collisionPadding={collisionPadding}
				anchor={anchor}
			>
				<MenuPrimitive.Popup
					data-slot="menu-modal-content"
					onClick={(event) => {
						event.stopPropagation();
						onClick?.(event);
					}}
					className={cn(
						'z-[101] max-h-(--available-height) w-max min-w-[11rem] max-w-[calc(100vw-1.5rem)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[4px] border border-[var(--border)] bg-[var(--popover)] p-1 text-[var(--popover-foreground)] shadow-none outline-none',
						className,
					)}
					{...props}
				/>
			</MenuPrimitive.Positioner>
		</MenuPrimitive.Portal>
	);
}

function MenuModalHeader({
	className,
	...props
}: React.ComponentProps<'div'>) {
	return (
		<div
			data-slot="menu-modal-header"
			className={cn('px-3 py-2.5', className)}
			{...props}
		/>
	);
}

function MenuModalGroup({ ...props }: MenuPrimitive.Group.Props) {
	return <MenuPrimitive.Group data-slot="menu-modal-group" {...props} />;
}

function MenuModalLabel({
	className,
	inset,
	...props
}: MenuPrimitive.GroupLabel.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.GroupLabel
			data-slot="menu-modal-label"
			data-inset={inset}
			className={cn(
				'px-3 py-1.5 text-xs font-medium text-[var(--muted-foreground)] data-inset:pl-8',
				className,
			)}
			{...props}
		/>
	);
}

function MenuModalItem({
	className,
	inset,
	variant = 'default',
	active = false,
	...props
}: MenuPrimitive.Item.Props & {
	inset?: boolean;
	variant?: 'default' | 'destructive';
	active?: boolean;
}) {
	return (
		<MenuPrimitive.Item
			data-slot="menu-modal-item"
			data-inset={inset}
			data-variant={variant}
			data-active={active || undefined}
			className={cn(
				ITEM_BASE_CLASS,
				'data-inset:pl-8',
				active &&
					'bg-[var(--accent)] font-semibold text-[var(--accent-foreground)]',
				variant === 'destructive' &&
					'text-[var(--destructive)] focus:bg-[var(--destructive)]/10 focus:text-[var(--destructive)] data-[highlighted]:bg-[var(--destructive)]/10 data-[highlighted]:text-[var(--destructive)] active:bg-[var(--destructive)]/15 data-[variant=destructive]:*:[svg]:text-[var(--destructive)]',
				className,
			)}
			{...props}
		/>
	);
}

function MenuModalRadioGroup({ ...props }: MenuPrimitive.RadioGroup.Props) {
	return (
		<MenuPrimitive.RadioGroup data-slot="menu-modal-radio-group" {...props} />
	);
}

function MenuModalRadioItem({
	className,
	children,
	inset,
	...props
}: MenuPrimitive.RadioItem.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.RadioItem
			data-slot="menu-modal-radio-item"
			data-inset={inset}
			className={cn(
				ITEM_BASE_CLASS,
				'pr-9 data-inset:pl-8 data-[checked]:bg-[var(--accent)] data-[checked]:font-semibold data-[checked]:text-[var(--accent-foreground)]',
				className,
			)}
			{...props}
		>
			{children}
			<span
				data-slot="menu-modal-radio-indicator"
				className="pointer-events-none absolute right-2.5 flex items-center justify-center text-[var(--foreground)]"
			>
				<MenuPrimitive.RadioItemIndicator>
					<CheckIcon size={16} weight="fill" aria-hidden="true" />
				</MenuPrimitive.RadioItemIndicator>
			</span>
		</MenuPrimitive.RadioItem>
	);
}

function MenuModalCheckboxItem({
	className,
	children,
	checked,
	inset,
	...props
}: MenuPrimitive.CheckboxItem.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.CheckboxItem
			data-slot="menu-modal-checkbox-item"
			data-inset={inset}
			checked={checked}
			className={cn(
				ITEM_BASE_CLASS,
				'pr-9 data-inset:pl-8',
				className,
			)}
			{...props}
		>
			{children}
			<span
				data-slot="menu-modal-checkbox-indicator"
				className="pointer-events-none absolute right-2.5 flex items-center justify-center text-[var(--foreground)]"
			>
				<MenuPrimitive.CheckboxItemIndicator>
					<CheckIcon size={16} weight="fill" aria-hidden="true" />
				</MenuPrimitive.CheckboxItemIndicator>
			</span>
		</MenuPrimitive.CheckboxItem>
	);
}

function MenuModalSeparator({
	className,
	...props
}: MenuPrimitive.Separator.Props) {
	return (
		<MenuPrimitive.Separator
			data-slot="menu-modal-separator"
			className={cn('-mx-1 my-1 h-px bg-[var(--border)]/70', className)}
			{...props}
		/>
	);
}

function MenuModalShortcut({
	className,
	...props
}: React.ComponentProps<'span'>) {
	return (
		<span
			data-slot="menu-modal-shortcut"
			className={cn(
				'ml-auto font-mono text-xs tracking-wide text-[var(--muted-foreground)]',
				className,
			)}
			{...props}
		/>
	);
}

function MenuModalSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
	return <MenuPrimitive.SubmenuRoot data-slot="menu-modal-sub" {...props} />;
}

function MenuModalSubTrigger({
	className,
	inset,
	children,
	...props
}: MenuPrimitive.SubmenuTrigger.Props & {
	inset?: boolean;
}) {
	return (
		<MenuPrimitive.SubmenuTrigger
			data-slot="menu-modal-sub-trigger"
			data-inset={inset}
			className={cn(
				ITEM_BASE_CLASS,
				'data-inset:pl-8 data-popup-open:bg-[color-mix(in_srgb,var(--popover-foreground)_9%,transparent)] data-open:bg-[color-mix(in_srgb,var(--popover-foreground)_9%,transparent)]',
				className,
			)}
			{...props}
		>
			{children}
			<CaretRightIcon className="ml-auto" aria-hidden="true" />
		</MenuPrimitive.SubmenuTrigger>
	);
}

function MenuModalSubContent({
	align = 'start',
	alignOffset = -4,
	side = 'right',
	sideOffset = 4,
	className,
	...props
}: MenuModalContentProps) {
	return (
		<MenuModalContent
			data-slot="menu-modal-sub-content"
			align={align}
			alignOffset={alignOffset}
			side={side}
			sideOffset={sideOffset}
			showBackdrop={false}
			className={cn('min-w-[8rem]', className)}
			{...props}
		/>
	);
}

export {
	MenuModal,
	MenuModalPortal,
	MenuModalTrigger,
	MenuModalContent,
	MenuModalHeader,
	MenuModalGroup,
	MenuModalLabel,
	MenuModalItem,
	MenuModalRadioGroup,
	MenuModalRadioItem,
	MenuModalCheckboxItem,
	MenuModalSeparator,
	MenuModalShortcut,
	MenuModalSub,
	MenuModalSubTrigger,
	MenuModalSubContent,
};
