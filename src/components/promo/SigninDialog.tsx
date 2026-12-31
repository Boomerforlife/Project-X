"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_GOOGLE, AUTH_MODE } from "@/lib/auth/config";
import { googleSignIn } from "@/lib/auth/session";
import { promo } from "@/lib/promo/client";
import type { ModalState } from "@/lib/promo/controller";
import { routes } from "@/lib/routes";
import { SigninDialogBody } from "./SigninDialogBody";

/** Local development has no Google provider: the button is shown so the window can be reviewed, and leads to dev sign-in. */
const SHOW_GOOGLE = AUTH_GOOGLE || AUTH_MODE === "dev";

/**
 * The sign-in window: a native modal <dialog>, so focus is held inside, Escape closes it and the page behind is inert.
 * Focus goes back to whatever opened it. Sign-in itself is the app's existing Supabase flow.
 */
export default function SigninDialog({ modal }: { modal: ModalState }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [here] = useState(() => `${window.location.pathname}${window.location.search}`);
  const returnTo = modal.returnTo ?? (window.location.pathname === "/" ? null : here);
  const later = modal.continueTo;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!d.open) d.showModal();
    return () => {
      if (d.open) d.close();
      // A prompt that opened the window has left the page by now: put focus back on the content instead of nowhere.
      const back = opener?.isConnected && opener !== document.body ? opener : document.getElementById("main");
      if (back?.id === "main") back.tabIndex = -1;
      back?.focus({ preventScroll: true });
    };
  }, []);

  // Put in the way of "Next question": closing it goes on to the next question.
  const close = () => {
    promo()?.closeModal();
    if (later) router.push(later);
  };

  const google = async () => {
    promo()?.method("google");
    if (AUTH_MODE === "dev") {
      ref.current?.close();
      router.push(routes.login(returnTo));
      return;
    }
    setBusy(true);
    setError("");
    const r = await googleSignIn(returnTo ?? "/dashboard/");
    if (!r.ok) {
      setBusy(false);
      setError(r.message);
    }
  };

  return (
    <dialog
      ref={ref}
      className="signin"
      aria-labelledby="signin-title"
      aria-describedby="signin-desc"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <SigninDialogBody
        feature={modal.feature}
        returnTo={returnTo}
        google={SHOW_GOOGLE}
        onGoogle={() => void google()}
        onMethod={(m) => {
          promo()?.method(m);
          ref.current?.close();
        }}
        onClose={close}
        onLeave={() => promo()?.closeModal()}
        gate={modal.gate}
        busy={busy}
        error={error}
      />
    </dialog>
  );
}
