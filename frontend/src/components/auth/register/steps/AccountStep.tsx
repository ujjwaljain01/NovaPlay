// src/components/auth/steps/AccountStep.tsx

import { useFormContext } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormMessage } from '@/components/form';
import { REGISTER_FIELD_ATTRIBUTES } from '@/components/auth/auth-form.config';
import type { RegisterFormValues } from '@/features/auth/validation';

export function AccountStep() {
    const { register, formState: { errors } } = useFormContext<RegisterFormValues>();

    return (
        <div className="space-y-4">
            <div className="space-y-1.5 group/input">
                <Label htmlFor="fullName" className="transition-colors group-focus-within/input:text-foreground">
                    Full Name
                </Label>
                <Input
                    id="fullName"
                    type="text"
                    placeholder="Alex Rivera"
                    {...REGISTER_FIELD_ATTRIBUTES.fullName}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? 'register-fullName-error' : undefined}
                    className="h-11 bg-background transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                    {...register('fullName')}
                />
                {errors.fullName && (
                    <FormMessage
                        id="register-fullName-error"
                        className="text-[var(--destructive)] animate-in slide-in-from-top-1 fade-in"
                    >
                        {errors.fullName.message}
                    </FormMessage>
                )}
            </div>

            <div className="space-y-1.5 group/input">
                <Label htmlFor="email" className="transition-colors group-focus-within/input:text-foreground">
                    Email Address
                </Label>
                <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    {...REGISTER_FIELD_ATTRIBUTES.email}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'register-email-error' : undefined}
                    className="h-11 bg-background transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                    {...register('email')}
                />
                {errors.email && (
                    <FormMessage
                        id="register-email-error"
                        className="text-[var(--destructive)] animate-in slide-in-from-top-1 fade-in"
                    >
                        {errors.email.message}
                    </FormMessage>
                )}
            </div>

            <div className="space-y-1.5 group/input">
                <Label htmlFor="username" className="transition-colors group-focus-within/input:text-foreground">
                    Username
                </Label>
                <Input
                    id="username"
                    placeholder="cool_creator_99"
                    {...REGISTER_FIELD_ATTRIBUTES.username}
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={errors.username ? 'register-username-error' : undefined}
                    className="h-11 bg-background transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring"
                    {...register('username')}
                />
                {errors.username && (
                    <FormMessage
                        id="register-username-error"
                        className="text-[var(--destructive)] animate-in slide-in-from-top-1 fade-in"
                    >
                        {errors.username.message}
                    </FormMessage>
                )}
            </div>
        </div>
    );
}
