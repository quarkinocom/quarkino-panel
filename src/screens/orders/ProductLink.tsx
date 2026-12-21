"use client";
import Link from "next/link";
import * as React from "react";

import type { OrderLine } from "./orders";

/** The product a line was sold from, on its page in the stock. A free line has none. */
export function ProductLink({
  line: { productEntryId },
  children,
}: {
  line: OrderLine;
  children: React.ReactNode;
}) {
  if (!productEntryId) return children;
  return (
    <Link
      href={`/commerce/inventory/products/${encodeURIComponent(productEntryId)}`}
      prefetch={false}
      className="focus-visible:outline-ring rounded-mark hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {children}
    </Link>
  );
}
