import "server-only";
import { MessageVisibilityRepository } from "../repo/message-visibility.repo";

import { ProInboxRepository, type InboxThread } from "../repo/pro-inbox.repo";
import { AuthUser } from "@/shared/auth/auth.types";
import { resolveActingPractitionerUserId } from "@/shared/auth/resolve-practitioner-context";

export class ProInboxService {
  static async getInbox(authUser: AuthUser): Promise<InboxThread[]> {
    if (
      authUser.role !== "doctor" &&
      (authUser.role as string) !== "practitioner" &&
      authUser.role !== "assistant"
    ) {
      return [];
    }

    const practitionerId = await ProInboxRepository.getPractitionerIdFromUserId(
      await resolveActingPractitionerUserId(authUser)
    );
    if (!practitionerId) return [];

    const hidden = await MessageVisibilityRepository.hiddenIds(authUser.id, "bounded");
    return ProInboxRepository.getInboxForPractitioner(practitionerId, hidden);
  }
}