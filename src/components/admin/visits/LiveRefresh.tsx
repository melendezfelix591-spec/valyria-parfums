'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Trae las visitas nuevas cada 20 segundos mientras la página está a la vista */
export default function LiveRefresh({ every = 20000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const tick = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < every - 500) return;
      last = Date.now();
      router.refresh();
    };
    const id = setInterval(tick, every);
    const onShow = () => { if (document.visibilityState === 'visible' && Date.now() - last > 5000) { last = Date.now(); router.refresh(); } };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onShow); };
  }, [router, every]);
  return (
    <span className="vlive" title="Se actualiza sola cada 20 segundos">
      <i aria-hidden="true" /> En vivo
    </span>
  );
}
