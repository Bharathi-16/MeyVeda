import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/shared/auth/resolve-practitioner-context", () => ({ resolveActingPractitionerUserId: async (u: { id: string }) => u.id }));
vi.mock("@/backend/realtime/realtime-signal", () => ({
  RealtimeTopics: { patientInbox: () => "p", practitionerInbox: () => "d", community: () => "c" },
  broadcastSignalAfterResponse: () => undefined,
}));

const message = { id: "11111111-1111-1111-1111-111111111111", consultation_id: "c1", direction: "patient_to_doctor", sent_at: "2026-11-24T10:00:00Z", attachment_path: null as string | null };
const unsend = vi.fn();
const markUnreadFrom = vi.fn();
const hide = vi.fn();
vi.mock("@/backend/repo/message.repo", () => ({
  MessageRepository: {
    getMessageForAction: async () => message,
    getConsultationParticipants: async () => ({ patient_id: "pat", practitioner_id: "doc" }),
    getPatientIdFromUserId: async () => "pat",
    getPractitionerIdFromUserId: async () => "doc",
    isOwnOrFamilyPatient: async () => true,
    getRelatedConsultationIdsFor: async () => ["c1"],
    getInboxOwnerPatientId: async () => "pat",
    unsend: (...a: unknown[]) => unsend(...a),
    markUnreadFrom: (...a: unknown[]) => markUnreadFrom(...a),
  },
}));
vi.mock("@/backend/repo/message-visibility.repo", () => ({
  MessageVisibilityRepository: { hide: (...a: unknown[]) => hide(...a), hiddenIds: async () => new Set() },
}));

import { MessageService } from "@/backend/service/message.service";

const patient = { id: "user-pat", role: "patient" } as never;
const doctor = { id: "user-doc", role: "doctor" } as never;

describe("chat message menu rules", () => {
  beforeEach(() => {
    unsend.mockClear();
    markUnreadFrom.mockClear();
    hide.mockClear();
  });

  it("lets the sender's side unsend, but not the other side", async () => {
    await MessageService.messageAction(patient, message.id, "unsend");
    expect(unsend).toHaveBeenCalledTimes(1);
    await expect(MessageService.messageAction(doctor, message.id, "unsend")).rejects.toThrow(/own messages/);
  });

  it("marks a received message unread, never your own", async () => {
    await MessageService.messageAction(doctor, message.id, "markUnread");
    expect(markUnreadFrom).toHaveBeenCalledWith(message, ["c1"]);
    await expect(MessageService.messageAction(patient, message.id, "markUnread")).rejects.toThrow(/received/);
  });

  it("deletes for the person asking only", async () => {
    await MessageService.messageAction(doctor, message.id, "deleteForMe");
    expect(hide).toHaveBeenCalledWith("user-doc", "bounded", message.id);
  });
});
