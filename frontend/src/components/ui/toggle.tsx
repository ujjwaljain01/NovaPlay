'use client';

import * as React from 'react';
import { Toggle as TogglePrimitive } from '@base-ui/react/toggle';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const toggleVariants = cva(
	"group/toggle inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 rounded-[3px] text-sm font-medium whitespace-nowrap outline-none origin-center transition-[background-color,border-color,color,box-shadow,opacity,scale] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:hover:bg-foreground/90 aria-pressed:hover:text-background data-[pressed]:bg-foreground data-[pressed]:text-background data-[pressed]:hover:bg-foreground/90 data-[pressed]:hover:text-background [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 ",
	{
		variants: {
			variant: {
				default: 'bg-transparent text-muted-foreground',
				outline:
					'border border-input bg-transparent text-foreground hover:bg-muted hover:text-foreground aria-pressed:border-foreground data-[pressed]:border-foreground',
			},
			size: {
				default:
					'h-8 min-w-8 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5',
				sm: "h-7 min-w-7 px-2.5 text-[0.8rem] has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
				lg: 'h-9 min-w-9 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3',
			},
		},
		defaultVariants: {
			variant: 'default',
			size: 'default',
		},
	},
);

type SquashPhase = 'a' | 'b' | null;

function Toggle<Value extends string = string>({
	className,
	variant = 'default',
	size = 'default',
	onPressedChange,
	onAnimationEnd,
	...props
}: TogglePrimitive.Props<Value> & VariantProps<typeof toggleVariants>) {
	const [squashPhase, setSquashPhase] = React.useState<SquashPhase>(null);

	const handlePressedChange: NonNullable<
		TogglePrimitive.Props<Value>['onPressedChange']
	> = (pressed, eventDetails) => {
		setSquashPhase((prev) => (prev === 'a' ? 'b' : 'a'));
		onPressedChange?.(pressed, eventDetails);
	};

	const handleAnimationEnd: NonNullable<
		TogglePrimitive.Props<Value>['onAnimationEnd']
	> = (event) => {
		if (
			event.target === event.currentTarget &&
			(event.animationName === 'toggle-squash-a' ||
				event.animationName === 'toggle-squash-b')
		) {
			setSquashPhase(null);
		}
		onAnimationEnd?.(event);
	};

	return (
		<TogglePrimitive
			data-slot="toggle"
			data-squash={squashPhase ?? undefined}
			className={
				typeof className === 'function'
					? (state) =>
							cn(
								toggleVariants({ variant, size }),
								className(state),
							)
					: cn(toggleVariants({ variant, size, className }))
			}
			onPressedChange={handlePressedChange}
			onAnimationEnd={handleAnimationEnd}
			{...props}
		/>
	);
}

export { Toggle, toggleVariants };
