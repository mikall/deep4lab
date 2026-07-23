import { NavigationLink } from "#/components/shared/navigation-link";
import { cn } from "#/utils/utils";

const DEFAULT_LOGO_HEIGHT = 30;

export type OpenHandsLogoButtonProps = {
  className?: string;
  /** Mantenuto per compatibilita' con i punti che passavano classi all'SVG. */
  logoClassName?: string;
  logoWidth?: number;
  logoHeight?: number;
  /** Rail compressa: al posto del marchio esteso resta la sigla. */
  compact?: boolean;
};

/**
 * Marchio DEEP4IT al posto del logo OpenHands.
 *
 * E' testo, non un'immagine: resta nitido a ogni dimensione e non richiede un
 * file SVG da mantenere. Il font e' una pila di sistema — Avenir Next e Futura
 * sono presenti su macOS e danno il taglio geometrico da wordmark — con ripiego
 * sul sans-serif di sistema altrove, cosi' non serve scaricare nulla in rete.
 */
export function OpenHandsLogoButton({
  className,
  logoHeight = DEFAULT_LOGO_HEIGHT,
  compact = false,
}: OpenHandsLogoButtonProps = {}) {
  const isCompact = compact;
  // Nella rail compressa resta la sigla, altrimenti il marchio per esteso.
  const label = isCompact ? "D4" : "DEEP4IT";

  return (
    <NavigationLink
      to="/conversations"
      // Nome del marchio: non va tradotto.
      // eslint-disable-next-line i18next/no-literal-string
      aria-label="DEEP4IT"
      className={cn("flex items-center", className)}
    >
      <span
        data-testid="deep4it-wordmark"
        className="shrink-0 select-none whitespace-nowrap font-bold leading-none text-white"
        style={{
          fontFamily:
            '"Avenir Next", "Futura", "SF Pro Display", -apple-system, system-ui, sans-serif',
          // La dimensione segue l'altezza richiesta dal contenitore che lo ospita.
          fontSize: `${Math.round(logoHeight * (isCompact ? 0.72 : 0.62))}px`,
          letterSpacing: isCompact ? "0.04em" : "0.14em",
        }}
      >
        {label.split("").map((char, i) => (
          <span
            key={`${char}-${i}`}
            // Il "4" in tono attenuato: dà ritmo al marchio senza introdurre
            // un colore di brand che il tema non possiede.
            className={char === "4" ? "text-[var(--oh-muted)]" : undefined}
          >
            {char}
          </span>
        ))}
      </span>
    </NavigationLink>
  );
}
