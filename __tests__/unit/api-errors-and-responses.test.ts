import { describe, expect, it } from "vitest";

import {
  AppError,
  AuthenticationError,
  AuthorizationError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from "@/shared/api/api-error";
import { apiError, apiSuccess } from "@/shared/api/api-response";

describe("AppError hierarchy", () => {
  it.each([
    [AuthenticationError, 401, "Unauthenticated"],
    [AuthorizationError, 403, "Unauthorized to perform this action"],
    [ForbiddenError, 403, "Access forbidden"],
    [ValidationError, 400, "Validation Error"],
    [RateLimitError, 429, "Too many requests. Please try again later."],
    [NotFoundError, 404, "Not found"],
  ])("%o has status %i and a default message", (ErrorClass, status, message) => {
    const err = new ErrorClass();
    expect(err.statusCode).toBe(status);
    expect(err.message).toBe(message);
    expect(err.isOperational).toBe(true);
    expect(err).toBeInstanceOf(ErrorClass);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toBeInstanceOf(Error);
  });

  it("defaults AppError to 500", () => {
    const err = new AppError("boom");
    expect(err.statusCode).toBe(500);
    expect(err.message).toBe("boom");
  });

  it("keeps a custom message and validation details", () => {
    const err = new ValidationError("Bad slot", { field: "slotId" });
    expect(err.message).toBe("Bad slot");
    expect(err.details).toEqual({ field: "slotId" });
  });

  it("can be marked non-operational", () => {
    expect(new AppError("db down", 503, false).isOperational).toBe(false);
  });
});

describe("api responses", () => {
  it("wraps data in a success envelope", async () => {
    const res = apiSuccess({ id: 1 }, "Created", 201);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ success: true, message: "Created", data: { id: 1 } });
  });

  it("defaults success to 200 / 'Success'", async () => {
    const res = apiSuccess(null);
    expect(res.status).toBe(200);
    expect((await res.json()).message).toBe("Success");
  });

  it("builds an error envelope with a code and details", async () => {
    const res = apiError("Slot taken", 409, "SLOT_CONFLICT", { slotId: "s1" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      success: false,
      message: "Slot taken",
      error: { code: "SLOT_CONFLICT", details: { slotId: "s1" } },
    });
  });

  it("defaults errors to 500 INTERNAL_ERROR", async () => {
    const res = apiError("Oops");
    expect(res.status).toBe(500);
    expect((await res.json()).error.code).toBe("INTERNAL_ERROR");
  });
});
