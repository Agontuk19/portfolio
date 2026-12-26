import { SIGNATURE_BOX, SIGNATURE_OUTLINE } from "./signature-path";

/** The owner's signature. It writes itself in when the site opens. */
export function Signature({ className }: Readonly<{ className?: string }>) {
  return (
    <svg viewBox={SIGNATURE_BOX} className={className} data-signature="" aria-hidden="true">
      <path fill="currentColor" d={SIGNATURE_OUTLINE} />
    </svg>
  );
}
