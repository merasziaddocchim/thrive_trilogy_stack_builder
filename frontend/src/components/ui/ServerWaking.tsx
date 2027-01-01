'use client';
// Says why a page is still waiting, once it has waited a few seconds. Shown only while the server has
// not answered lately: if it has, it is not waking up, and the sentence would be untrue.
import { useEffect, useState } from 'react';
import { serverIsAwake } from '@/lib/server-wake';
import { SERVER_WAKING, NOTHING_LOST } from '@/lib/constants';

const SAY_SO_AFTER_MS = 4_000;

export function ServerWaking({ waiting, typed = false }: { waiting: boolean; typed?: boolean }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setLate(!serverIsAwake()), SAY_SO_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [waiting]);

  // The empty element stays on the page, so a screen reader announces the sentence when it arrives.
  return (
    <div role="status">
      {waiting && late && (
        <p className="mt-4 rounded-md bg-surface-subtle p-3 text-sm text-body">
          {SERVER_WAKING}
          {typed && ` ${NOTHING_LOST}`}
        </p>
      )}
    </div>
  );
}
