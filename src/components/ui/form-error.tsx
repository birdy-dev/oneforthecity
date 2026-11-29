import { cn } from "cn";

export function FormError({ message, className }: { message?: string; className?: string }) {
  if (!message) return null;

  return (
    <p role="alert" className={cn("text-sm text-red-700", className)}>
      {message}
    </p>
  );
}
