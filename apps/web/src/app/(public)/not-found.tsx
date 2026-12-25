import Link from "next/link";
import { ArrowIcon } from "@/components/icons";

export default function NotFound() {
  return (
    <div className="bg-navy text-white">
      <div className="mx-auto max-w-[1100px] px-[22px] pt-16 pb-24 lg:px-[50px]">
        <p className="text-mist text-2xl font-semibold">404</p>
        <h1 className="mt-2 text-5xl font-extrabold tracking-[-0.03em] lg:text-[4.25rem]">
          This page doesn’t exist
        </h1>
        <p className="text-mist mt-5 max-w-[560px] text-xl leading-[1.45]">
          The address may be mistyped, or the page may have moved.
        </p>
        <Link
          href="/"
          className="bg-sand text-ink hover:bg-cream mt-9 inline-flex min-h-[52px] items-center rounded-full px-[26px] text-lg font-semibold transition-colors"
        >
          Go to the home page
          <ArrowIcon />
        </Link>
      </div>
    </div>
  );
}
