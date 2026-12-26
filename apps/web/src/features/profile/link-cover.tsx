import { SIGNATURE_OUTLINE } from "@/components/signature-path";

export const COVER_SIZE = { width: 1200, height: 630 };

const NAVY_EDGE = "M654 0C596 120 756 210 712 340S556 520 622 630H1200V0Z";
const LIGHT_EDGE = "M624 0C566 120 726 210 682 340S526 520 592 630H1200V0Z";
const STAR =
  "M0-1C.12-.25 .25-.12 1 0C.25 .12 .12 .25 0 1C-.12 .25-.25 .12-1 0C-.25-.12-.12-.25 0-1Z";

// Drawn as a picture, because the image renderer knows no stylesheet. The colors are those of
// `globals.css`: cream, fog, navy, rule, sand and accent bar.
const ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#ece8e0"/>
<path d="${LIGHT_EDGE}" fill="#c3cad6"/>
<path d="${NAVY_EDGE}" fill="#161d2a"/>
<clipPath id="navy"><path d="${NAVY_EDGE}"/></clipPath>
<g clip-path="url(#navy)" fill="none" stroke="#3a4558">
<circle cx="968" cy="310" r="190" stroke-width="1.5"/>
<circle cx="968" cy="310" r="290" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round"/>
</g>
<path transform="translate(752 252) scale(.6856)" d="${SIGNATURE_OUTLINE}" fill="#f3e6cf"/>
<path transform="translate(1118 96) scale(17)" d="${STAR}" fill="#f3e6cf"/>
<circle cx="742" cy="498" r="6" fill="#8fa0b5"/>
</svg>`;

const FLOURISH = `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="30" viewBox="0 0 168 30"><path d="M4 18C58 0 98 36 164 16" fill="none" stroke="#8fa0b5" stroke-width="5" stroke-linecap="round"/></svg>`;

const picture = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** The opening thought of a longer headline: a cover is read at a glance. */
export function shortHeadline(headline: string): string {
  const [opening = ""] = headline.split(/[,.;:]\s|[.]$/);
  return opening.trim();
}

/** The picture that messengers and social networks show beside a link to the site. */
export function LinkCover({ name, headline }: Readonly<{ name: string; headline: string }>) {
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", fontFamily: "Figtree" }}>
      {/* eslint-disable @next/next/no-img-element -- rendered to a picture, not to a page */}
      <img
        src={picture(ARTWORK)}
        alt=""
        width={COVER_SIZE.width}
        height={COVER_SIZE.height}
        style={{ position: "absolute", top: 0, left: 0 }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: 590,
          height: "100%",
          paddingLeft: 72,
        }}
      >
        <div
          style={{
            display: "block",
            lineClamp: 3,
            fontSize: name.length > 30 ? 56 : 72,
            fontWeight: 800,
            letterSpacing: -2,
            lineHeight: 1.09,
            color: "#161d2a",
          }}
        >
          {name}
        </div>
        <img
          src={picture(FLOURISH)}
          alt=""
          width={168}
          height={30}
          style={{ marginTop: 16, marginBottom: 20 }}
        />
        {/* eslint-enable @next/next/no-img-element */}
        <div
          style={{
            display: "block",
            lineClamp: 3,
            fontSize: 28,
            fontWeight: 500,
            lineHeight: 1.36,
            color: "#4a5262",
          }}
        >
          {shortHeadline(headline)}
        </div>
      </div>
    </div>
  );
}
