import { afterEach, describe, expect, it, vi } from "vitest";

// sha256("admin123")
const HASH = "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9";

async function loadAuth() {
  vi.resetModules();
  vi.stubEnv("VITE_DEMO_USERNAME", "admin, lahari");
  vi.stubEnv("VITE_DEMO_PASSWORD_SHA256", HASH);
  return (await import("../api/auth.js")).authApi;
}

describe("demo login (mock mode)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts every listed username with the shared password", async () => {
    const auth = await loadAuth();
    await expect(auth.login("admin", "admin123")).resolves.toMatchObject({ authenticated: true, username: "admin" });
    await expect(auth.login("lahari", "admin123")).resolves.toMatchObject({ authenticated: true, username: "lahari" });
  });

  it("rejects a wrong password or unknown username with 401", async () => {
    const auth = await loadAuth();
    await expect(auth.login("admin", "wrong")).rejects.toMatchObject({ status: 401 });
    await expect(auth.login("someone", "admin123")).rejects.toMatchObject({ status: 401 });
  });
});
