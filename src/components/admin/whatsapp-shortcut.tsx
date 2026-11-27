import { ExternalLink, MessageCircle } from "lucide-react";

import { buttonClasses } from "@/components/ui/button";
import type { WhatsAppLink } from "@/lib/whatsapp";

const KIND_LABELS = {
  pending: "Asks the patient to confirm the reserved time",
  confirmed: "Tells the patient the appointment is confirmed",
  rescheduled_pending: "Tells the patient about the new time and asks them to confirm",
  rescheduled_confirmed: "Tells the patient about the new, confirmed time",
  cancelled: "Tells the patient the appointment was cancelled",
} as const;

/**
 * A plain link: opening it sends nothing, changes no status and records nothing. The staff member
 * reads the message in WhatsApp, edits it if needed and sends it themselves.
 */
export function WhatsAppShortcut({ link }: { link: WhatsAppLink }) {
  return (
    <div data-testid="whatsapp-shortcut">
      <h2 className="font-sans text-xl font-semibold tracking-normal">WhatsApp message</h2>
      {link.ok ? (
        <>
          <p className="mt-1 text-sm text-ink-500">{KIND_LABELS[link.kind]}.</p>
          <blockquote
            className="mt-4 whitespace-pre-wrap break-words rounded-md border-l-4 border-sage-500 bg-sand-50 p-3.5 text-sm text-ink-900"
            data-testid="whatsapp-preview"
          >
            {link.text}
          </blockquote>
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "secondary", className: "mt-4 w-full" })}
            data-testid="whatsapp-open"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            Open WhatsApp
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <p className="mt-3 text-xs leading-relaxed text-ink-500">
            Review the message in WhatsApp and send it yourself. Nothing is sent from here, and
            opening WhatsApp does not change or record anything on this appointment.
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-ink-500" data-testid="whatsapp-unavailable">
          {link.reason === "status"
            ? "No message for a finished appointment."
            : link.reason === "phone"
              ? "The patient's number is not in a format WhatsApp accepts. Call them instead."
              : "The message would be too long for a WhatsApp link."}
        </p>
      )}
    </div>
  );
}
