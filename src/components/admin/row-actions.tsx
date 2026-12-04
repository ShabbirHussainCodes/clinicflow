"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Phone } from "lucide-react";

import { changeStatusAction } from "@/app/admin/(protected)/actions";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { AppointmentStatus } from "@/lib/validation/admin";

/**
 * Call the patient and, for a booking that is still pending, confirm it, straight from a list.
 * Confirming uses the same server action (and database rules) as the appointment page.
 */
export function RowActions({
  id,
  patientName,
  phone,
  status,
  className,
}: {
  id: string;
  patientName: string;
  /** International number, e.g. +919000046411. */
  phone: string;
  status: AppointmentStatus;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  if (status !== "pending" && status !== "confirmed") return null;

  function confirm() {
    setMessage(null);
    startTransition(async () => {
      const result = await changeStatusAction({ appointmentId: id, status: "confirmed" }).catch(
        () => ({
          ok: false as const,
          message: "The connection was interrupted. Please try again.",
        }),
      );
      if (result.ok) router.refresh();
      else setMessage(result.message);
    });
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <a
        href={`tel:${phone}`}
        aria-label={`Call ${patientName}`}
        className={buttonClasses({ variant: "secondary", size: "md", className: "min-h-11" })}
      >
        <Phone className="size-4" aria-hidden="true" /> Call
      </a>
      {status === "pending" ? (
        <Button
          size="md"
          loading={pending}
          onClick={confirm}
          aria-label={`Confirm ${patientName}'s appointment`}
          icon={<CircleCheck className="size-4" aria-hidden="true" />}
          data-testid="row-confirm"
        >
          Confirm
        </Button>
      ) : null}
      <span role="status" className="text-sm font-medium text-danger-700 empty:hidden">
        {message}
      </span>
    </div>
  );
}
