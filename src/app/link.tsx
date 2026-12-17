import NextLink from "next/link";
import type { ComponentProps } from "react";

// Avoid speculative requests for every visible sidebar link and video card.
export default function Link(
  props: Omit<ComponentProps<typeof NextLink>, "prefetch">,
) {
  return <NextLink {...props} prefetch={false} />;
}
