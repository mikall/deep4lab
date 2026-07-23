import { useCallback, useEffect, useRef, useState } from "react";

interface CdpTarget {
  id: string;
  type: string;
  url: string;
  title?: string;
}

/**
 * Vista viva e interattiva del browser dell'agente.
 *
 * Il frontend DevTools di Chrome viene servito attraverso l'ingress dell'app
 * (rotte /devtools e /json), quindi arriva dalla stessa origine: e' raggiungibile
 * senza CORS e — cosa decisiva — il suo documento e' ispezionabile da qui, il che
 * permette di nascondere l'ispettore e lasciare solo lo screencast.
 *
 * Lo screencast mostra la pagina in tempo reale e inoltra click, digitazione e
 * scroll al browser reale: a differenza dello screenshot, qui si naviga davvero.
 *
 * Disponibile solo se l'agent-server e' avviato con OH_CDP_PORT; senza quella
 * variabile /json/list non risponde e il pannello ricade sullo screenshot.
 */
export function useCdpPageTarget(): {
  target: CdpTarget | null;
  isChecking: boolean;
} {
  const [target, setTarget] = useState<CdpTarget | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch("/json/list", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const targets: CdpTarget[] = await res.json();
        const page = targets.find(
          (t) => t.type === "page" && !t.url.startsWith("devtools://"),
        );
        if (!cancelled)
          setTarget((prev) => (prev?.id === page?.id ? prev : (page ?? null)));
      } catch {
        if (!cancelled) setTarget(null);
      } finally {
        if (!cancelled) setIsChecking(false);
      }
    };

    poll();
    // Il target cambia identita' quando l'agente apre una nuova scheda.
    const timer = setInterval(poll, 4000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return { target, isChecking };
}

/**
 * Riduce il DevTools al solo screencast: nasconde il riquadro dell'ispettore e
 * allarga la vista della pagina a tutta la larghezza disponibile.
 *
 * La larghezza va imposta in pixel: lo SplitWidget di DevTools gestisce il
 * dimensionamento per conto suo e ignora width:100%. Un ResizeObserver la tiene
 * allineata quando il pannello viene ridimensionato.
 */
function stripInspectorChrome(frame: HTMLIFrameElement): (() => void) | void {
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) return undefined;

  if (!doc.getElementById("oh-only-screencast")) {
    const style = doc.createElement("style");
    style.id = "oh-only-screencast";
    style.textContent = `
      .split-widget > .widget.vbox:not(.screencast) { display: none !important; }
      [class*="resizer"] { display: none !important; }
      .infobar, .infobar-container { display: none !important; }
    `;
    doc.head.appendChild(style);
  }

  const screencastEl = doc.querySelector<HTMLElement>(".screencast");

  // Due residui dello split vivono dentro shadow root, dove il foglio di stile
  // iniettato non arriva: la maniglia di ridimensionamento e il contenitore del
  // riquadro nascosto, che continua a disegnare il proprio bordo sinistro
  // azzurro. Vanno spenti elemento per elemento, scendendo negli shadow root.
  // `contains` non attraversa gli shadow root, quindi il riquadro da spegnere si
  // riconosce dalla posizione: e' quello che comincia dove finisce lo screencast.
  const hideSplitLeftovers = (root: Document | ShadowRoot, depth = 0) => {
    if (depth > 8) return;
    const scRight = screencastEl?.getBoundingClientRect().right ?? 0;
    root.querySelectorAll<HTMLElement>("*").forEach((el) => {
      const cls = el.className?.toString() ?? "";
      const isResizer = /resizer/i.test(cls);
      const isHiddenPane =
        /shadow-split-widget-contents/.test(cls) &&
        scRight > 0 &&
        el.getBoundingClientRect().left >= scRight - 1;
      if (isResizer || isHiddenPane) {
        el.style.setProperty("display", "none", "important");
      }
      if (el.shadowRoot) hideSplitLeftovers(el.shadowRoot, depth + 1);
    });
  };
  hideSplitLeftovers(doc);

  // Attiva la modalita' "touch" (il ditino) della barra screencast: con il
  // cursore a mano la pagina si trascina e si scorre, che e' il modo naturale di
  // muoversi qui dentro. Si clicca una sola volta, altrimenti la si spegnerebbe.
  if (!doc.documentElement.dataset.ohTouchMode) {
    const findTouchButton = (
      root: Document | ShadowRoot,
      depth = 0,
    ): HTMLElement | null => {
      if (depth > 8) return null;
      for (const el of root.querySelectorAll<HTMLElement>("button")) {
        const label = `${el.title} ${el.getAttribute("aria-label") ?? ""}`;
        if (/touch/i.test(label)) return el;
      }
      for (const el of root.querySelectorAll<HTMLElement>("*")) {
        if (el.shadowRoot) {
          const found = findTouchButton(el.shadowRoot, depth + 1);
          if (found) return found;
        }
      }
      return null;
    };
    const touchButton = findTouchButton(doc);
    if (touchButton) {
      touchButton.click();
      doc.documentElement.dataset.ohTouchMode = "on";
    }
  }

  const screencast = screencastEl;
  const container = screencast?.parentElement;
  if (!screencast || !container) return undefined;

  // Il frame e' same-origin ma TypeScript vede un Window generico: questi due
  // costruttori vanno presi dalla sua realm, non da quella del documento host.
  const frameWin = win as Window & {
    Event: typeof Event;
    ResizeObserver: typeof ResizeObserver;
  };

  const fit = () => {
    // DevTools puo' ricreare questi elementi: si rispengono a ogni riadattamento.
    hideSplitLeftovers(doc);
    const width = container.getBoundingClientRect().width;
    if (width > 0) {
      screencast.style.setProperty("width", `${width}px`, "important");
      screencast.style.setProperty("flex", "1 1 100%", "important");
      frameWin.dispatchEvent(new frameWin.Event("resize"));
    }
  };

  fit();
  const observer = new frameWin.ResizeObserver(fit);
  observer.observe(container);
  return () => observer.disconnect();
}

export function LiveBrowserView({ target }: { target: CdpTarget }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const cleanupRef = useRef<(() => void) | void>(undefined);

  // `ws` deve puntare all'ingress, non a Chrome: il WebSocket passa di li'.
  const wsParam = `${window.location.host}/devtools/page/${target.id}`;
  const src = `/devtools/inspector.html?ws=${wsParam}`;

  const handleLoad = useCallback(() => {
    const frame = frameRef.current;
    if (!frame) return;
    // DevTools costruisce la sua UI dopo il load: si riprova finche' lo
    // screencast non esiste, poi si smette.
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      const cleanup = stripInspectorChrome(frame);
      if (cleanup || attempts > 40) {
        window.clearInterval(timer);
        cleanupRef.current = cleanup;
      }
    }, 250);
  }, []);

  useEffect(() => () => cleanupRef.current?.(), []);

  return (
    <iframe
      key={target.id}
      ref={frameRef}
      onLoad={handleLoad}
      // eslint-disable-next-line i18next/no-literal-string
      title="Browser dell'agente"
      src={src}
      data-testid="live-browser-view"
      className="h-full w-full border-0"
      allow="clipboard-read; clipboard-write"
    />
  );
}
