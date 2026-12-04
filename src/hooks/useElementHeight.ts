"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Tinggi elemen (px) yang selalu mengikuti ukuran sebenarnya, mis. baris judul tabel yang menempel (sticky),
 * agar posisi & ruang gulir dihitung dari tampilan asli, bukan angka tetap yang bisa meleset.
 * Pasang `ref` yang dikembalikan ke elemennya; nilai 0 sampai elemen tampil.
 */
export function useElementHeight<T extends HTMLElement>(): [(node: T | null) => void, number] {
  const [height, setHeight] = useState(0);
  const observerRef = useRef<ResizeObserver | null>(null);

  const ref = useCallback((node: T | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node) return;

    setHeight(node.offsetHeight);
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => setHeight(node.offsetHeight));
      observer.observe(node);
      observerRef.current = observer;
    }
  }, []);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  return [ref, height];
}
