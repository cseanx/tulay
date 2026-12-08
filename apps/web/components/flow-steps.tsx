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
    <ol className={cn("grid gap-3 sm:grid-cols-4", className)}>
      {steps.map((step, index) => {
        const status = step.status ?? "todo";
        return (
          <li
            key={step.label}
            className={cn(
              "rounded-2xl border p-3 transition-colors",
              status === "done" && "border-success/25 bg-success/5",
              status === "current" && "border-primary/30 bg-primary/5",
              status === "todo" && "border-border bg-card/60",
            )}
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold",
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
              <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                {step.detail}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
