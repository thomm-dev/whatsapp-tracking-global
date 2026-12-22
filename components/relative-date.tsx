"use client";

import { useEffect, useState } from "react";
import { formatDate, formatRelativeDate } from "@/lib/format";

/**
 * Data relativa ("Hoje, 14:32") depende de `new Date()` e do fuso do
 * navegador: o servidor renderiza um valor e o client outro, quebrando a
 * hidratação. O texto final só é calculado após a montagem no client.
 */
export function RelativeDate({ value }: { value: string | null }) {
  const [text, setText] = useState(() => formatDate(value));

  useEffect(() => {
    setText(formatRelativeDate(value));
  }, [value]);

  return <span suppressHydrationWarning>{text}</span>;
}
