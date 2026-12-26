"use server";

import { revalidatePath } from "next/cache";
import { actionError, type ActionState } from "@gdg/core/lib/action-state";
import { requirePermission } from "@gdg/core/lib/auth/rbac";
import { db } from "@gdg/core/lib/db";
import type { CertificateKind } from "@gdg/core/modules/progress/rules";
import { CERTIFICATE_KINDS, issueForEvent, revokeCertificate, setCertificateKind } from "./commands";

const isKind = (v: unknown): v is CertificateKind => (CERTIFICATE_KINDS as readonly unknown[]).includes(v);
const UUID = /^[0-9a-f-]{36}$/i;

export async function issueCertificatesAction(eventId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { user } = await requirePermission("certificates:manage");
    const kind = fd.get("kind") ?? "participation";
    if (!UUID.test(eventId) || !isKind(kind)) return { ok: false, message: "Pick a certificate type." };
    const n = await issueForEvent(db, user.id, eventId, kind);
    revalidatePath("/admin/certificates");
    return { ok: true, message: n === 0 ? "Everyone who has earned one already has a certificate." : `Issued ${n} ${kind} certificate${n === 1 ? "" : "s"}.` };
  } catch (err) {
    return actionError(err, "issue certificates");
  }
}

export async function setCertificateKindAction(registrationId: string, kind: CertificateKind): Promise<ActionState> {
  try {
    const { user } = await requirePermission("certificates:manage");
    if (!UUID.test(registrationId) || !isKind(kind)) return { ok: false, message: "Invalid request." };
    await setCertificateKind(db, user.id, registrationId, kind);
    revalidatePath("/admin/certificates");
    return { ok: true, message: `Set to ${kind}.` };
  } catch (err) {
    return actionError(err, "set certificate kind");
  }
}

export async function revokeCertificateAction(certificateId: string, reason: string): Promise<ActionState> {
  try {
    const { user } = await requirePermission("certificates:manage");
    if (!UUID.test(certificateId)) return { ok: false, message: "Invalid request." };
    const done = await revokeCertificate(db, user.id, certificateId, reason);
    revalidatePath("/admin/certificates");
    return done ? { ok: true, message: "Revoked." } : { ok: false, message: "Already revoked." };
  } catch (err) {
    return actionError(err, "revoke certificate");
  }
}
