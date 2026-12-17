import { test, expect } from "@playwright/test";
import { sharedRead } from "../src/lib/public-cache";

test("Redis reuses a public projection, invalidates by generation and fails open", async () => {
  let calls = 0,
    generation: string | null = null,
    value: string | null = null;
  const load = async () => ({ id: ++calls });
  const send = async ([op, , body, ex, ttl]: string[]) => {
    if (op === "MGET") return [generation, value];
    if (ex === "NX") {
      generation = body;
      return "OK";
    }
    expect([op, ex, ttl]).toEqual(["SET", "EX", "1800"]);
    value = body;
    return "OK";
  };
  const read = () => sharedRead("public", load, send);
  expect(await read()).toEqual({ id: 1 });
  expect(await read()).toEqual({ id: 1 });
  generation = "changed";
  expect(await read()).toEqual({ id: 2 });
  generation = null;
  expect(await read()).toEqual({ id: 3 });
  expect(
    await sharedRead("public", load, async () => {
      throw Error();
    }),
  ).toEqual({ id: 4 });
});
