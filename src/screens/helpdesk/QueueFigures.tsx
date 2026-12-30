"use client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

import { QUEUES, type Queue } from "./desk";
import { useCounts } from "./desk-reads";

const DOT: Readonly<Record<Queue, string>> = {
  mine: "bg-primary",
  unassigned: "bg-warning",
  department: "bg-info",
  all: "bg-foreground-subtle",
  waiting: "bg-danger",
};

/** The queues, each with what is open in it. A number the server did not give is left out. */
export function QueueFigures({
  queue,
  onQueue,
  className,
}: {
  queue: Queue;
  onQueue: (next: Queue) => void;
  className?: string;
}) {
  const { reading } = usePage();
  const { data } = useCounts();
  const count = (one: Queue) => (one === "waiting" ? data?.chatsWaiting : data?.[one]);
  return (
    <div
      role="group"
      aria-label={reading.words("queues")}
      className={cn(
        "-mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0",
        className,
      )}
    >
      {QUEUES.map((one) => {
        const many = count(one);
        return (
          <Button
            key={one}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={one === queue}
            className={cn(
              "shrink-0",
              one === queue && "border-primary bg-primary-subtle text-primary",
            )}
            onClick={() => onQueue(one)}
          >
            <span aria-hidden="true" className={cn("size-2 rounded-full", DOT[one])} />
            {`${reading.words(`queue-${one}`)} `}
            {typeof many === "number" && (
              <span className="font-semibold tabular-nums">
                {formatNumber(many, { locale: reading.locale })}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
