import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./crypto";

const key = Buffer.from(new Uint8Array(32).map((_, i) => i * 7)).toString("base64");

describe("cifrado de tokens", () => {
  it("cifra y descifra", async () => {
    const c = await encryptSecret("1//refresh-token-ficticio", key);
    expect(c.startsWith("v1:")).toBe(true);
    expect(c).not.toContain("refresh");
    expect(await decryptSecret(c, key)).toBe("1//refresh-token-ficticio");
  });
  it("cada cifrado usa un IV distinto", async () => {
    expect(await encryptSecret("x", key)).not.toBe(await encryptSecret("x", key));
  });
  it("rechaza claves incorrectas o datos manipulados", async () => {
    const c = await encryptSecret("secreto", key);
    const other = Buffer.from(new Uint8Array(32).fill(1)).toString("base64");
    await expect(decryptSecret(c, other)).rejects.toThrow();
    await expect(decryptSecret(c.slice(0, -4) + "AAAA", key)).rejects.toThrow();
    await expect(encryptSecret("x", "corta")).rejects.toThrow();
  });
});
