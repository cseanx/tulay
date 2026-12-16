import { cn } from "@/lib/utils";

type Step = {
  label: string;
  detail?: string;
  status?: "done" | "current" | "todo";
};

export function FlowSteps({
  steps,
  className,
}: {
  steps: Step[];
  className?: string;
}) {
  return (
    <ol className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3", className)}>
      {steps.map((step, index) => {
        const status = step.status ?? "todo";
        return (
          <li
            key={step.label}
            aria-current={status === "current" ? "step" : undefined}
            className={cn(
              "rounded-2xl border p-3 transition-colors",
              status === "done" && "border-success/25 bg-success/10",
              status === "current" && "border-primary/30 bg-primary/5",
              status === "todo" && "border-border bg-card/70",
            )}
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  status === "done" && "bg-success text-white",
                  status === "current" && "bg-primary text-primary-foreground",
                  status === "todo" && "bg-muted text-muted-foreground",
                )}
              >
                {status === "done" ? "✓" : index + 1}
              </span>
              <span className="text-xs font-semibold text-foreground">
                {step.label}
              </span>
            </div>
            {step.detail ? (
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                {step.detail}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
