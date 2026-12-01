// src/components/theme/ThemeMenu.tsx
import {
	CheckIcon,
	DesktopIcon,
	MoonIcon,
	SunDimIcon,
	MoonStarsIcon,
} from '@/components/icons';
import {
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { useTheme } from '@/hooks/use-theme';

export function ThemeMenu() {
    const { theme, setTheme } = useTheme();

    const items = [
        {
            label: 'Light',
            value: 'light',
            icon: SunDimIcon,
        },
        {
            label: 'Dark',
            value: 'dark',
            icon: MoonIcon,
        },
        {
            label: 'Night',
            value: 'night',
            icon: MoonStarsIcon,
        },
        {
            label: 'System',
            value: 'system',
            icon: DesktopIcon,
        },
    ] as const;

    return (
        <DropdownMenuContent 
            align="end" 
            className="w-44 rounded-[3px] border border-[var(--border)] bg-[var(--popover)] p-1 text-[var(--popover-foreground)] shadow-none"
        >
            {items.map((item) => {
                const Icon = item.icon;
                const isActive = theme === item.value;
                
                return (
                    <DropdownMenuItem
                        key={item.value}
                        onClick={() => setTheme(item.value)}
                        className={`flex items-center gap-3 cursor-pointer rounded-[3px] px-2 py-1.5 text-sm transition-colors
                            ${isActive 
                                ? 'bg-accent text-accent-foreground font-medium' 
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                            }
                        `}
                    >
                        <Icon weight={isActive ? 'fill' : 'regular'} size={18} />
                        <span className="flex-1">{item.label}</span>
                        {isActive && (
							<CheckIcon
								size={16}
								weight="fill"
								className="text-foreground"
							/>
                        )}
                    </DropdownMenuItem>
                );
            })}
        </DropdownMenuContent>
    );
}
