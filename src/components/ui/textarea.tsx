import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The multi-line twin of `Input`: the same field styling, and 16px text so
 * iOS doesn't zoom on focus.
 */
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        className={cn(
          "w-full rounded-lg border border-input bg-card/70 px-3.5 py-2.5 text-base leading-relaxed text-foreground caret-primary shadow-sm backdrop-blur-sm transition-[border-color,box-shadow,background-color] duration-200 ease-soft placeholder:text-muted-foreground/60 hover:border-border focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/20",
          className,
        )}
        {...props}
      />
    );
  },
);
