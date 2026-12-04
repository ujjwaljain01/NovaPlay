// src/components/auth/PasswordInput.tsx

import * as React from 'react';
import { EyeIcon, EyeSlashIcon } from '@/components/icons';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type PasswordInputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const PasswordInput = React.forwardRef<
    HTMLInputElement,
    PasswordInputProps
>(({ className, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);

    return (
        <div className="relative">
            <Input
                {...props}
                ref={ref}
                type={showPassword ? 'text' : 'password'}
                className={cn('pr-11', className)}
            />

            <Button
                type="button"
                variant="ghost"
                size="icon"
                tabIndex={-1}
                onClick={(e) => {
                    e.preventDefault();
                    setShowPassword((prev) => !prev);
                }}
                className="absolute right-0.5 top-0 bottom-0 my-auto h-10 w-10 text-muted-foreground hover:bg-transparent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
                {showPassword ? (
					<EyeSlashIcon className="h-4 w-4" />
                ) : (
					<EyeIcon className="h-4 w-4" />
                )}

                <span className="sr-only">
                    {showPassword ? 'Hide password' : 'Show password'}
                </span>
            </Button>
        </div>
    );
});

PasswordInput.displayName = 'PasswordInput';
