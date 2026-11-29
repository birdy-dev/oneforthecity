import { cn } from "cn";
import { useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import type { ComponentPropsWithRef } from "react";

import { fieldSurfaceStyles } from "@/src/components/ui/form-control-styles";

type Props = ComponentPropsWithRef<"textarea">;

function characterCount(value: Props["value"]) {
  return String(value ?? "").replace(/\r\n?/g, "\n").length;
}

export function Textarea({
  "aria-describedby": describedBy,
  className,
  defaultValue,
  form,
  maxLength,
  onChange,
  ref,
  rows = 4,
  value,
  ...props
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const countId = useId();
  const [uncontrolledCount, setUncontrolledCount] = useState(() => characterCount(defaultValue));
  const controlled = value != null;
  const count = controlled ? characterCount(value) : uncontrolledCount;
  const showCount = maxLength !== undefined && maxLength >= 0;

  useImperativeHandle(ref, () => textareaRef.current!, []);

  useEffect(() => {
    const textarea = textareaRef.current!;
    if (controlled) return;

    const ownerForm = textarea.form;
    let resetTimer: ReturnType<typeof setTimeout> | undefined;
    function syncCount() {
      setUncontrolledCount(textarea.value.length);
    }
    function handleReset() {
      clearTimeout(resetTimer);
      resetTimer = setTimeout(syncCount, 0);
    }

    syncCount();
    ownerForm?.addEventListener("reset", handleReset);
    return () => {
      ownerForm?.removeEventListener("reset", handleReset);
      clearTimeout(resetTimer);
    };
  }, [controlled, defaultValue, form]);

  return (
    <div
      className={cn(
        fieldSurfaceStyles,
        "grid w-full max-w-full min-w-0 justify-self-start overflow-hidden has-[>textarea[cols]]:w-fit",
        "has-[>textarea:disabled]:opacity-50 has-[>textarea:focus-visible]:border-ui-ring has-[>textarea:focus-visible]:ring-[3px] has-[>textarea:focus-visible]:ring-ui-ring has-[>textarea:is([data-invalid],[aria-invalid=true])]:border-ui-destructive",
        className,
      )}
    >
      <textarea
        {...props}
        aria-describedby={
          showCount ? [describedBy, countId].filter(Boolean).join(" ") : describedBy
        }
        className="block w-full min-w-0 resize-none scrollbar-thin scrollbar-thumb-ui-input scrollbar-track-transparent overflow-auto rounded-[inherit] bg-transparent px-3 py-2 text-base font-normal text-ui-foreground outline-hidden placeholder:text-ui-muted-foreground placeholder:opacity-100 disabled:cursor-not-allowed"
        data-slot="textarea"
        defaultValue={defaultValue}
        form={form}
        maxLength={maxLength}
        onChange={(event) => {
          if (!controlled) setUncontrolledCount(event.currentTarget.value.length);
          onChange?.(event);
        }}
        ref={textareaRef}
        rows={rows}
        value={value}
      />
      {showCount && (
        <div className="px-3 pb-1 text-right text-xs wrap-anywhere text-ui-muted-foreground tabular-nums">
          <span aria-hidden="true">
            {count}/{maxLength}
          </span>
          <span className="sr-only" id={countId}>
            {count} of {maxLength} characters
          </span>
        </div>
      )}
    </div>
  );
}
