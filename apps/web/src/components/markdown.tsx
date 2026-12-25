import type { ComponentProps } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * The one Markdown renderer, for every page and the dashboard preview. Raw HTML is never
 * rendered, and unsafe link protocols are removed by react-markdown's default URL filter.
 */
const components: Components = {
  h2: (props) => (
    <h2 className="text-ink mt-10 mb-3 text-3xl font-bold tracking-tight" {...props} />
  ),
  h3: (props) => <h3 className="text-ink mt-8 mb-2 text-2xl font-semibold" {...props} />,
  h4: (props) => <h4 className="text-ink mt-6 mb-2 text-xl font-semibold" {...props} />,
  p: (props) => <p className="my-4" {...props} />,
  ul: (props) => <ul className="my-4 list-disc space-y-1.5 pl-6" {...props} />,
  ol: (props) => <ol className="my-4 list-decimal space-y-1.5 pl-6" {...props} />,
  a: ({ href, ...props }) => {
    const external = typeof href === "string" && /^https?:/.test(href);
    return (
      <a
        href={href}
        className="text-ink font-medium underline underline-offset-4 hover:no-underline"
        {...(external && { rel: "noopener noreferrer" })}
        {...props}
      />
    );
  },
  blockquote: (props) => (
    <blockquote className="border-accent-bar text-slate my-6 border-l-4 pl-5" {...props} />
  ),
  code: (props) => <code className="bg-paper rounded px-1.5 py-0.5 text-[0.9em]" {...props} />,
  pre: (props) => (
    <pre
      className="bg-navy my-6 overflow-x-auto rounded-xl p-5 text-sm text-white [&_code]:bg-transparent [&_code]:p-0"
      {...props}
    />
  ),
  table: (props) => (
    <div className="my-6 overflow-x-auto">
      <table className="w-full border-collapse text-left" {...props} />
    </div>
  ),
  th: (props) => <th className="border-edge border-b-2 px-3 py-2 font-semibold" {...props} />,
  td: (props) => <td className="border-edge border-b px-3 py-2" {...props} />,
  hr: () => <hr className="border-edge my-10" />,
  // Images in Markdown would come from anywhere. Covers and portraits use the media library.
  img: ({ alt }) => (alt ? <span>{alt}</span> : null),
};

export function Markdown({
  children,
  className,
}: Readonly<{ children: string } & Pick<ComponentProps<"div">, "className">>) {
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  );
}
