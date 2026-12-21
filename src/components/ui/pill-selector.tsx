import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "cn";
import type { ComponentPropsWithRef } from "react";

type Props<Value extends string> = Omit<
  ComponentPropsWithRef<typeof RadioGroup>,
  "children" | "className" | "defaultValue" | "onValueChange" | "value"
> & {
  className?: string;
  options: readonly { value: Value; label: string }[];
  value: Value | "";
  onValueChange: (value: Value) => void;
};

// Shows a short list of choices as pills. Use `Select` when there are too many to fit in a row.
export function PillSelector<Value extends string>({
  className,
  options,
  value,
  onValueChange,
  ...props
}: Props<Value>) {
  return (
    <RadioGroup
      data-slot="pill-selector"
      className={cn("group relative flex flex-wrap gap-2", className)}
      value={value}
      onValueChange={(nextValue) => onValueChange(nextValue as Value)}
      {...props}
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-full border border-ui-input bg-ui-background px-4 text-sm font-medium whitespace-nowrap text-ui-foreground shadow-xs transition-colors outline-none select-none group-aria-invalid:border-ui-destructive hover:bg-ui-muted focus-visible:ring-[3px] focus-visible:ring-ui-ring data-checked:border-ui-primary data-checked:bg-ui-primary data-checked:text-ui-primary-foreground data-disabled:cursor-not-allowed data-disabled:opacity-50"
        >
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
