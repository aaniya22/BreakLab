// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { cart } from "../content";
import { suite } from "../grading/roles";
import { execute } from "../runner/engine";
import { useSession } from ".";

afterEach(() => localStorage.clear());

const accepted = {
  actions: cart.fixtures[0].actions,
  field: "cart.notebook",
  value: "1",
};
const signal = () => new AbortController().signal;

// A runner that answers only when the test releases it.
function delayed() {
  const waiting: ((fail?: boolean) => void)[] = [];
  const runner: typeof execute = (...args) =>
    new Promise((resolve, reject) =>
      waiting.push((fail) =>
        fail ? reject(new Error("boom")) : resolve(execute(...args)),
      ),
    );
  async function release(fail?: boolean) {
    await act(async () => {
      waiting.shift()!(fail);
      await new Promise((done) => setTimeout(done));
    });
  }
  return { runner, release, waiting };
}

test("counts every fixture and the accepted test once", async () => {
  const seen: string[] = [];
  const rows = await suite(
    cart,
    cart.original,
    accepted,
    signal(),
    undefined,
    execute,
    (done, total) => seen.push(done + "/" + total),
  );
  const total = cart.fixtures.length + 1;
  expect(rows.map((r) => r.id)).toEqual([
    ...cart.fixtures.map((f) => f.id),
    "@learner",
  ]);
  expect(seen).toEqual(
    Array.from({ length: total + 1 }, (_, i) => i + "/" + total),
  );
});

test("a single Reviewer fixture has a total of one", async () => {
  const seen: string[] = [];
  await suite(
    cart,
    cart.original,
    accepted,
    signal(),
    cart.fixtures[0].id,
    execute,
    (done, total) => seen.push(done + "/" + total),
  );
  expect(seen).toEqual(["0/1", "1/1"]);
});

function start() {
  const session = renderHook(() => useSession(cart, "developer"));
  const delay = delayed();
  let late!: (done: number, total: number) => void;
  function begin() {
    let outcome!: Promise<unknown>;
    act(() => {
      outcome = session.result.current
        .operate((_, abort, onCase) => {
          late = onCase;
          return suite(
            cart,
            cart.original,
            null,
            abort,
            undefined,
            delay.runner,
            onCase,
          );
        })
        .catch((error: Error) => error.message);
    });
    return outcome;
  }
  return { session, ...delay, begin, late: () => late };
}

test("progress advances and clears on completion and failure", async () => {
  const run = start();
  const total = cart.fixtures.length;
  let outcome = run.begin();
  expect(run.session.result.current.cases).toEqual({ done: 0, total });
  await run.release();
  expect(run.session.result.current.cases).toEqual({ done: 1, total });
  for (let i = 1; i < total; i++) await run.release();
  expect(await outcome).toHaveLength(total);
  expect(run.session.result.current.cases).toBeNull();

  outcome = run.begin();
  await run.release(true);
  expect(await outcome).toBe("boom");
  expect(run.session.result.current.cases).toBeNull();
});

test("a late callback from a stopped run cannot touch the next run", async () => {
  const run = start();
  const total = cart.fixtures.length;
  const first = run.begin();
  const obsolete = run.late();
  act(() => run.session.result.current.stop());
  expect(run.session.result.current.cases).toBeNull();
  act(() => obsolete(3, total));
  expect(run.session.result.current.cases).toBeNull();

  run.begin();
  act(() => obsolete(3, total));
  expect(run.session.result.current.cases).toEqual({ done: 0, total });
  await run.release(); // the obsolete request answers late
  expect(await first).toBeUndefined();
  expect(run.session.result.current.cases).toEqual({ done: 0, total });
});

test("an edit cancels the run and ignores its callbacks", () => {
  const run = start();
  void run.begin();
  const obsolete = run.late();
  act(() => run.session.result.current.update({ source: "// edited" }));
  act(() => obsolete(2, 5));
  expect(run.session.result.current.cases).toBeNull();
  expect(run.session.result.current.busy).toBe(false);
});