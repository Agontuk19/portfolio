import { useEffect, useState } from "react";
import type { SaveFailure } from "@/lib/api/save-result";
import { setUnsaved } from "./unsaved";

/** What an editor holds, compared with what is saved. Leaving with unsaved changes asks first. */
export function useDraft<Value>(initial: Value, firstNotice = "") {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [notice, setNotice] = useState(firstNotice);
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  const isChanged = value !== saved;

  useEffect(() => {
    if (!isChanged) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    setUnsaved(true);
    window.addEventListener("beforeunload", warn);
    return () => {
      setUnsaved(false);
      window.removeEventListener("beforeunload", warn);
    };
  }, [isChanged]);

  return {
    value,
    saved,
    isChanged,
    notice,
    failure,
    errors: failure?.fields ?? {},
    change: (next: (current: Value) => Value) => {
      setNotice("");
      setValue(next);
    },
    fail(reason: SaveFailure) {
      setFailure(reason);
      setNotice("");
    },
    /** `sent` is what was saved. Anything written since then stays, and stays unsaved. */
    succeed(sent: Value, text: string, stored: Value = sent) {
      setFailure(null);
      setSaved(stored);
      setValue((current) => (current === sent ? stored : current));
      setNotice(text);
    },
  };
}
