import { BrowserSnapshot } from "./browser-snapshot";
import { BrowserChromeBar } from "./browser-chrome-bar";
import { EmptyBrowserMessage } from "./empty-browser-message";
import { LiveBrowserView, useCdpPageTarget } from "./live-browser-view";
import { useBrowserStore } from "#/stores/browser-store";

export function BrowserPanel() {
  const { url, screenshotSrc } = useBrowserStore();
  // Se il debug remoto e' attivo mostriamo la vista viva e navigabile,
  // altrimenti si ricade sullo screenshot inviato dall'agente.
  const { target } = useCdpPageTarget();
  const hasPage = Boolean(screenshotSrc) || Boolean(target);

  const imgSrc = screenshotSrc?.startsWith("data:image/png;base64,")
    ? screenshotSrc
    : `data:image/png;base64,${screenshotSrc ?? ""}`;

  const body = () => {
    if (target) return <LiveBrowserView target={target} />;
    if (screenshotSrc) return <BrowserSnapshot src={imgSrc} />;
    return <EmptyBrowserMessage />;
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col text-[var(--oh-muted)]">
      {/* Nella vista viva la barra indirizzi la fornisce gia' lo screencast, ed
          e' anche funzionante: mostrarne due sarebbe solo ridondanza. */}
      {!target && <BrowserChromeBar url={url} hasPage={hasPage} />}
      <div
        className={
          target
            ? "flex min-h-0 flex-1 flex-col bg-[var(--oh-surface)]"
            : "flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-hide bg-[var(--oh-surface)]"
        }
      >
        {body()}
      </div>
    </div>
  );
}
