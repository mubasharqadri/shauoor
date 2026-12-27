"use client";

import React, { useState } from "react";
import { Mail, MessageCircle, MessageSquare, Loader2 } from "lucide-react";
import { useToast } from "./Providers";
import { readJson } from "@/lib/http";

/**
 * Email / WhatsApp / SMS actions for a saved document.
 *
 * WhatsApp and SMS open the phone's own composer (`wa.me` / `sms:` deep links)
 * with the message pre-filled — no paid gateway needed — while a record of the
 * send is written to the outbox + audit trail through `/api/notify`. Email uses
 * the document's own endpoint when the page provides one (`onEmail`).
 */

/** Strips spaces, dashes and brackets; adds the country code for local numbers. */
export function normalizePhone(phone: string | null | undefined, countryCode = "92"): string {
  const digits = String(phone ?? "").replace(/[^\d+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `${countryCode}${digits.slice(1)}`;
  return digits;
}

export function whatsappLink(phone: string | null | undefined, message: string): string {
  const target = normalizePhone(phone);
  const text = encodeURIComponent(message);
  return target ? `https://wa.me/${target}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function smsLink(phone: string | null | undefined, message: string): string {
  const target = normalizePhone(phone);
  return `sms:${target ? `+${target}` : ""}?&body=${encodeURIComponent(message)}`;
}

export interface ShareActionsProps {
  /** Recipient phone (local or international formatting is fine). */
  phone?: string | null;
  email?: string | null;
  /** Message body used for WhatsApp / SMS / fallback email. */
  message: string;
  subject?: string;
  /** Permission module the user must be able to print, e.g. `receipts`. */
  module: string;
  recordId: string | number;
  attachmentName?: string;
  /** Custom email sender (e.g. the receipt PDF endpoint). */
  onEmail?: () => Promise<void> | void;
  /** Show text labels next to the icons. */
  withLabels?: boolean;
  className?: string;
}

export default function ShareActions({
  phone,
  email,
  message,
  subject,
  module,
  recordId,
  attachmentName,
  onEmail,
  withLabels = false,
  className = "",
}: ShareActionsProps) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const log = async (channel: "email" | "whatsapp" | "sms", to: string) => {
    try {
      await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          to,
          subject,
          message,
          attachmentName,
          module,
          recordId,
        }),
      });
    } catch {
      // Logging the share must never block the actual send.
    }
  };

  const handleEmail = async () => {
    setBusy(true);
    try {
      if (onEmail) {
        await onEmail();
      } else {
        const res = await fetch("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel: "email",
            to: email || "",
            subject,
            message,
            attachmentName,
            module,
            recordId,
          }),
        });
        const json = await readJson(res);
        if (!res.ok) throw new Error(json.error || "Email failed");
        toast(`Email queued for ${email}`);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Email failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsApp = () => {
    window.open(whatsappLink(phone, message), "_blank", "noopener,noreferrer");
    void log("whatsapp", normalizePhone(phone) || "unset");
    toast("WhatsApp opened with the message ready to send");
  };

  const handleSms = () => {
    window.location.href = smsLink(phone, message);
    void log("sms", normalizePhone(phone) || "unset");
    toast("SMS composer opened");
  };

  const base =
    "inline-flex items-center gap-1 rounded-lg border text-[11px] font-semibold transition disabled:opacity-50 px-1.5 py-1";
  const label = withLabels ? "pr-2" : "";

  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleEmail}
        disabled={busy}
        title={email ? `Email ${email}` : "Email this document"}
        className={`${base} ${label} border-emerald-200 text-emerald-800 hover:bg-emerald-50`}
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
        {withLabels && "Email"}
      </button>
      <button
        type="button"
        onClick={handleWhatsApp}
        title={phone ? `WhatsApp ${phone}` : "No phone number on this record"}
        className={`${base} ${label} border-green-200 text-green-700 hover:bg-green-50`}
      >
        <MessageCircle className="w-3.5 h-3.5" />
        {withLabels && "WhatsApp"}
      </button>
      <button
        type="button"
        onClick={handleSms}
        title={phone ? `SMS ${phone}` : "No phone number on this record"}
        className={`${base} ${label} border-sky-200 text-sky-700 hover:bg-sky-50`}
      >
        <MessageSquare className="w-3.5 h-3.5" />
        {withLabels && "SMS"}
      </button>
    </div>
  );
}
