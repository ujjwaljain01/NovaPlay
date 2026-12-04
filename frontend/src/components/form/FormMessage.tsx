// src/components/form/FormMessage.tsx
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface FormMessageProps {
    id?: string;
    message?: string;
    className?: string;
    children?: ReactNode; // 1. Add children to your types
}

export function FormMessage({ id, message, className, children }: FormMessageProps) {
    // 2. Allow it to use either the children or the message prop
    const content = children || message; 
    
    if (!content) return null;

    return (
        <p id={id} role="alert" className={cn('text-sm font-medium text-destructive', className)}>
            {content}
        </p>
    );
}