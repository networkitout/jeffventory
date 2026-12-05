import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { APIError } from "better-auth/api";
import { prisma } from "./db";
import { authConfig } from "./auth-config";
import { FRESH_SESSION_SECONDS, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./auth-policy";

/**
 * Header the auth route sets to one fixed value before calling Better Auth.
 * Every client deliberately shares one rate-limit bucket: behind the private
 * reverse proxy the real client address is not trustworthy, and a client-chosen
 * header (X-Forwarded-For) would let attackers evade the sign-in limit.
 */
export const AUTH_RATE_LIMIT_HEADER = "x-jeffventory-auth-bucket";
export const AUTH_RATE_LIMIT_BUCKET = "127.0.0.1";

function createAuth() {
  const config = authConfig();
  return betterAuth({
    appName: "Jeffventory",
    baseURL: config.origin,
    secret: config.secret,
    database: prismaAdapter(prisma, { provider: "sqlite" }),
    trustedOrigins: [config.origin],
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: PASSWORD_MIN_LENGTH, maxPasswordLength: PASSWORD_MAX_LENGTH },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24, freshAge: FRESH_SESSION_SECONDS, cookieCache: { enabled: false } },
    advanced: {
      useSecureCookies: config.secure,
      ipAddress: { ipAddressHeaders: [AUTH_RATE_LIMIT_HEADER] },
    },
    rateLimit: {
      enabled: true, storage: "database", window: 60, max: 120,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/passkey/generate-authenticate-options": { window: 60, max: 20 },
        "/passkey/verify-authentication": { window: 60, max: 20 },
      },
    },
    plugins: [
      admin(),
      passkey({
        rpName: "Jeffventory", rpID: config.rpID, origin: config.origin,
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        registration: {
          requireSession: true,
          afterVerification: async ({ verification }) => {
            if (!verification.registrationInfo?.userVerified) throw new APIError("FORBIDDEN", { message: "Verify your identity on your device." });
          },
        },
        authentication: {
          afterVerification: async ({ verification }) => {
            if (!verification.authenticationInfo.userVerified) throw new APIError("FORBIDDEN", { message: "Verify your identity on your device." });
          },
        },
      }),
    ],
  });
}

// Defer configuration until a request/CLI invocation; building needs no production secrets.
let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() { return instance ??= createAuth(); }
