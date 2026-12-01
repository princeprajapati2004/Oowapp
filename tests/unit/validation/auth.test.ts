import { describe, it, expect } from "vitest";
import {
  registerStartSchema,
  sendLoginOtpSchema,
  verifyLoginOtpSchema,
  businessDetailsSchema,
} from "@/lib/validation/auth";

describe("validation/auth: registerStartSchema", () => {
  it("accepts a valid phone + email", () => {
    const result = registerStartSchema.safeParse({ phone: "919876543210", email: "owner@example.com" });
    expect(result.success).toBe(true);
  });

  it("rejects a malformed email", () => {
    const result = registerStartSchema.safeParse({ phone: "919876543210", email: "not-an-email" });
    expect(result.success).toBe(false);
  });

  it("rejects a phone number containing letters", () => {
    const result = registerStartSchema.safeParse({ phone: "98765ABCDE", email: "owner@example.com" });
    expect(result.success).toBe(false);
  });

  it("rejects a too-short phone number", () => {
    const result = registerStartSchema.safeParse({ phone: "123", email: "owner@example.com" });
    expect(result.success).toBe(false);
  });
});

describe("validation/auth: sendLoginOtpSchema / verifyLoginOtpSchema", () => {
  it("requires a valid email to send an OTP", () => {
    expect(sendLoginOtpSchema.safeParse({ email: "a@b.com" }).success).toBe(true);
    expect(sendLoginOtpSchema.safeParse({ email: "invalid" }).success).toBe(false);
  });

  it("requires exactly a 6-digit numeric OTP", () => {
    expect(verifyLoginOtpSchema.safeParse({ email: "a@b.com", otp: "123456" }).success).toBe(true);
    expect(verifyLoginOtpSchema.safeParse({ email: "a@b.com", otp: "12345" }).success).toBe(false);
    expect(verifyLoginOtpSchema.safeParse({ email: "a@b.com", otp: "12345a" }).success).toBe(false);
  });
});

describe("validation/auth: businessDetailsSchema", () => {
  it("accepts a valid business name and known business type", () => {
    const result = businessDetailsSchema.safeParse({ businessName: "Spice Route Cafe", businessType: "CAFE" });
    expect(result.success).toBe(true);
  });

  it("rejects a too-short business name", () => {
    expect(businessDetailsSchema.safeParse({ businessName: "A", businessType: "CAFE" }).success).toBe(false);
  });

  it("rejects an unknown business type", () => {
    expect(businessDetailsSchema.safeParse({ businessName: "Valid Name", businessType: "SPACESHIP" }).success).toBe(
      false
    );
  });
});
