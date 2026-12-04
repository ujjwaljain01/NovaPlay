// src/components/auth/steps/SecurityStep.tsx

import { useFormContext } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import { FormMessage } from '@/components/form';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { REGISTER_FIELD_ATTRIBUTES } from '@/components/auth/auth-form.config';
import type { RegisterFormValues } from '@/features/auth/validation';

export function SecurityStep() {
    const { register, formState: { errors } } = useFormContext<RegisterFormValues>();

    return (
        <div className="space-y-5">
            <div className="space-y-2 group/input">
                <Label htmlFor="password" className="transition-colors group-focus-within/input:text-foreground">
                    Password
                </Label>
                <PasswordInput
                    id="password"
                    placeholder="••••••••"
                    {...REGISTER_FIELD_ATTRIBUTES.password}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? 'register-password-error' : undefined}
                    className="h-11 bg-background transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                    {...register('password')}
                />
                {errors.password && (
                    <FormMessage
                        id="register-password-error"
                        className="text-[var(--destructive)] animate-in slide-in-from-top-1 fade-in"
                    >
                        {errors.password.message}
                    </FormMessage>
                )}
            </div>

            <div className="space-y-2 group/input">
                <Label htmlFor="confirmPassword" className="transition-colors group-focus-within/input:text-foreground">
                    Confirm Password
                </Label>
                <PasswordInput
                    id="confirmPassword"
                    placeholder="••••••••"
                    {...REGISTER_FIELD_ATTRIBUTES.confirmPassword}
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={errors.confirmPassword ? 'register-confirmPassword-error' : undefined}
                    className="h-11 bg-background transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                    {...register('confirmPassword')}
                />
                {errors.confirmPassword && (
                    <FormMessage
                        id="register-confirmPassword-error"
                        className="text-[var(--destructive)] animate-in slide-in-from-top-1 fade-in"
                    >
                        {errors.confirmPassword.message}
                    </FormMessage>
                )}
            </div>
        </div>
    );
}