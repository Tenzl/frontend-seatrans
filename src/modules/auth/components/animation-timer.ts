/** Repeating visual pulse, cancelled when its owning component/effect is disposed. */
export function startRepeatingPulse(
  onChange: (active: boolean) => void,
  durationMs: number,
  delay = () => Math.random() * 4000 + 3000,
) {
  let timer: ReturnType<typeof setTimeout>;
  let stopped = false;
  const schedule = () => {
    timer = setTimeout(() => {
      if (stopped) return;
      onChange(true);
      if (stopped) return;
      timer = setTimeout(() => {
        if (stopped) return;
        onChange(false);
        if (!stopped) schedule();
      }, durationMs);
    }, delay());
  };
  schedule();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
