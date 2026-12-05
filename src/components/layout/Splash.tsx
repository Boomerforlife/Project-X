import { LoadingScreen } from "@/components/states/Loading";

/**
 * Branded first-load state for the signed-in app shells only (app, focus, auth): visible until the app hydrates
 * (AppReady), never padded with an artificial delay.
 *
 * Public pages (the (site) group) never render it: their content is server-rendered and readable at once, and a
 * full-screen overlay there would hide that content from readers, crawlers and site reviewers until scripts run.
 */
export function Splash() {
  return (
    <div id="splash" aria-hidden>
      <LoadingScreen fullscreen={false} rotate={false} />
    </div>
  );
}
