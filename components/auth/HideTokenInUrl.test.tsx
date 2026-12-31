// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import HideTokenInUrl from "./HideTokenInUrl";

it("replaces the current history entry, so going back never shows the token", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.history.pushState({ kept: true }, "", "/set-password/secret-token");
  const entries = window.history.length;
  const root = createRoot(document.createElement("div"));

  await act(async () => root.render(<HideTokenInUrl path="/set-password/link" />));

  expect(window.location.pathname).toBe("/set-password/link");
  expect(window.history.length).toBe(entries);
  expect(window.history.state).toEqual({ kept: true });
  await act(async () => root.unmount());
});
