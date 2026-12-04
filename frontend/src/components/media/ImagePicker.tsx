// src/components/media/ImagePicker.tsx

import { useEffect, useState, useRef } from 'react';

import { ImageIcon, PlusIcon, TrashIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ImagePickerProps {
    value?: File;
    onChange: (file?: File) => void;
    className?: string;
    placeholder?: string;
}

export function ImagePicker({
    value,
    onChange,
    className,
    placeholder = "Click to upload image"
}: ImagePickerProps) {
    const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Handle object URL creation and cleanup
    useEffect(() => {
        let isCurrent = true;

        if (!value) {
            queueMicrotask(() => {
                if (isCurrent) setPreview(null);
            });
            return () => {
                isCurrent = false;
            };
        }

        const objectUrl = URL.createObjectURL(value);
        queueMicrotask(() => {
            if (isCurrent) setPreview({ file: value, url: objectUrl });
        });

        return () => {
            isCurrent = false;
            URL.revokeObjectURL(objectUrl);
        };
    }, [value]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            onChange(file);
        }
    };

    const handleRemove = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        onChange(undefined);
        
        // Reset the input value so the same file can be uploaded again if needed
        if (inputRef.current) {
            inputRef.current.value = '';
        }
    };

    return (
        <div className={cn("relative group w-full overflow-hidden transition-all", className)}>
            {value && preview?.file === value ? (
                /* Active Preview State */
                <div className="relative aspect-video w-full rounded-[4px] overflow-hidden border border-border bg-muted/30">
                    <img 
                        src={preview.url} 
                        alt="Upload preview" 
                        className="w-full h-full object-cover"
                    />
                    
                    {/* Hover Overlay with Action */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center justify-center backdrop-blur-[2px]">
                        <Button 
                            type="button" 
                            variant="destructive" 
                            size="sm"
                            onClick={handleRemove}
                            className="gap-2 shadow-none transform translate-y-4 group-hover:translate-y-0 transition-transform text-white duration-200"
                        >
							<TrashIcon size={16} />
                            Remove Image
                        </Button>
                    </div>
                </div>
            ) : (
                /* Empty Upload State */
                <label 
                    className="flex flex-col items-center justify-center w-full aspect-video border border-dashed border-border rounded-[4px] cursor-pointer bg-card hover:bg-muted/50 border-border transition-colors duration-200"
                >
                    <div className="flex flex-col items-center justify-center pt-5 pb-6 text-muted-foreground group-hover:text-foreground transition-colors">
                        <div className="p-4 rounded-[3px] bg-background mb-4 shadow-none border border-border group-hover:text-foreground transition-colors">
							<span className="relative inline-flex">
								<ImageIcon size={24} />
								<PlusIcon
									size={14}
									aria-hidden="true"
									className="absolute -right-1 -bottom-1 rounded-full bg-background"
								/>
							</span>
                        </div>
                        
                        <p className="mb-2 text-sm font-semibold">
                            {placeholder}
                        </p>
                        <p className="text-xs text-muted-foreground/70">
                            SVG, PNG, JPG or WEBP (max. 4MB)
                        </p>
                    </div>
                    
                    <input 
                        ref={inputRef}
                        type="file" 
                        className="hidden" 
                        accept="image/*"
                        onChange={handleFileChange}
                    />
                </label>
            )}
        </div>
    );
}
