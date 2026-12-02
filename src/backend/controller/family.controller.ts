import { NextRequest } from "next/server";
import { FamilyService } from "../service/family.service";
import { getAuthUser } from "@/shared/auth/get-auth-user";
import { apiSuccess } from "@/shared/api/api-response";
import { auditRequest } from "@/shared/security/audit-log";
import { ValidationError } from "@/shared/api/api-error";

type MemberInput = Parameters<typeof FamilyService.addFamilyMember>[1];

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** Bad or missing fields used to crash deeper in the service and come back as a 500. */
function requireMember(member: unknown): MemberInput {
  const m = member as Record<string, unknown> | null;
  if (!m || typeof m !== "object") throw new ValidationError("Family member details are required");
  for (const field of ["fullName", "relationship", "dob"] as const) {
    if (!isText(m[field])) throw new ValidationError(`Family member ${field} is required`);
  }
  if (m.gender !== undefined && m.gender !== null && typeof m.gender !== "string") {
    throw new ValidationError("Family member gender must be text");
  }
  return m as unknown as MemberInput;
}

function requireId(id: unknown): string {
  if (!isText(id)) throw new ValidationError("Family member id is required");
  return id;
}

export class FamilyController {
  static async getFamilyMembers(req: NextRequest) {
    const authUser = await getAuthUser(req);
    const members = await FamilyService.getFamilyMembers(authUser);
    return apiSuccess(members);
  }

  static async handlePost(req: NextRequest) {
    const authUser = await getAuthUser(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new ValidationError("Invalid request body");

    const action = (body as { action?: unknown }).action;
    const payload = ((body as { payload?: unknown }).payload ?? {}) as Record<string, unknown>;
    if (typeof payload !== "object") throw new ValidationError("Invalid request body");

    switch (action) {
      case "addFamilyMember":
      {
        const member = requireMember(payload.member);
        await FamilyService.addFamilyMember(authUser, member);
        auditRequest(req, authUser, {
          action: "add_family_member",
          module: "family_members",
          metadata: { name: member.fullName, relationship: member.relationship },
        });
        break;
      }
      case "updateFamilyMember":
      {
        const id = requireId(payload.id);
        const member = requireMember(payload.member);
        await FamilyService.updateFamilyMember(authUser, id, member);
        auditRequest(req, authUser, {
          action: "update_family_member",
          module: "family_members",
          recordId: id,
          metadata: { name: member.fullName, relationship: member.relationship },
        });
        break;
      }
      case "deleteFamilyMember":
      {
        const id = requireId(payload.id);
        await FamilyService.deleteFamilyMember(authUser, id);
        auditRequest(req, authUser, { action: "remove_family_member", module: "family_members", recordId: id });
        break;
      }
      default:
        throw new ValidationError("Invalid action");
    }

    return apiSuccess({ success: true });
  }
}
