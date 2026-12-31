/**
 * The window's markup: named, described, both sign-in methods and every way out. Focus trapping, Escape and focus
 * restoration are the native modal <dialog>'s job and are checked in the browser.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FEATURE_REASON, FREE_BENEFITS, SigninDialogBody } from "./SigninDialogBody";

const render = (over: Partial<Parameters<typeof SigninDialogBody>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(SigninDialogBody, { feature: null, returnTo: "/jee/physics/", google: true, onGoogle() {}, onMethod() {}, onClose() {}, busy: false, error: "", ...over }),
  );

describe("sign-in window", () => {
  it("has the ids the dialog is labelled and described by", () => {
    const html = render();
    expect(html).toContain('id="signin-title"');
    expect(html).toContain('id="signin-desc"');
    expect(html).toContain("Your progress deserves to be saved.");
  });

  it("offers Google, email, log in, a named close button and a way back to practising", () => {
    const html = render();
    expect(html).toContain("Continue with Google");
    // Outside a Next build, Link drops the trailing slash.
    expect(html).toMatch(/href="\/signup\/?\?next=%2Fjee%2Fphysics%2F"/);
    expect(html).toMatch(/href="\/login\/?\?next=%2Fjee%2Fphysics%2F"/);
    expect(html).toContain('aria-label="Close"');
    expect(html).toContain("Maybe later — continue practising");
  });

  it("says what is at stake when it stands in the way", () => {
    const html = render({ gate: { via: "next", answered: 3 } });
    expect(html).toContain("3 answered. 0 saved.");
    expect(html).toContain("Maybe later — next question");
  });

  it("leaves Google out of a build without it", () => {
    expect(render({ google: false })).not.toContain("Continue with Google");
  });

  it("says why a feature needs an account", () => {
    expect(render({ feature: "bookmark" })).toContain(FEATURE_REASON.bookmark);
  });

  it("promises nothing that needs Plus as a free benefit", () => {
    expect(FREE_BENEFITS.join(" ")).not.toMatch(/mistake|study plan|unlimited|ad-free|no ads/i);
  });

  it("announces a failed sign-in", () => {
    expect(render({ error: "Google said no" })).toContain('role="alert"');
  });
});
