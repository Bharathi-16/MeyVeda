import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/shared/auth/resolve-practitioner-context", () => ({
  resolveActingPractitionerUserId: async () => "doctor-user",
}));
vi.mock("@/backend/repo/family.repo", () => ({
  FamilyRepository: {
    getFamilyMembers: async () => [
      { id: "f1", patient_id: "parent", full_name: "S. Kumaran", relationship: "parent", gender: "male" },
      { id: "f2", patient_id: "sibling", full_name: "Kavitha S", relationship: "sibling", gender: "female" },
    ],
  },
}));
const booked = vi.fn(async () => new Set(["parent"]));
vi.mock("@/backend/repo/registry.repo", () => ({
  RegistryRepository: {
    getPractitionerIdFromUserId: async () => "doctor-1",
    getPatientIdsBookedWithPractitioner: (...args: unknown[]) => booked(...(args as [])),
  },
}));

import { RegistryService } from "@/backend/service/registry.service";

describe("doctor's view of a patient's family", () => {
  it("lists only family members who booked with this doctor", async () => {
    const result = await RegistryService.getPatientFamily({ id: "u", role: "doctor" } as never, "owner");
    expect(result.map((m) => m.name)).toEqual(["S. Kumaran"]);
    expect(booked).toHaveBeenCalledWith("doctor-1", ["parent", "sibling"]);
  });

  it("shows nobody to a doctor none of them booked with", async () => {
    booked.mockResolvedValueOnce(new Set());
    expect(await RegistryService.getPatientFamily({ id: "u", role: "doctor" } as never, "owner")).toEqual([]);
  });
});
