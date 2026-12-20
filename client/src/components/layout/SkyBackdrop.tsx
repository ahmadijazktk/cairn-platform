/** Decorative sky behind the page sheet, with soft cloud light and the faded wordmark. */
export function SkyBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[70rem] overflow-hidden select-none">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--sky-top)_0%,var(--sky-mid)_45%,var(--sky-bottom)_100%)]" />
      <div className="absolute -top-24 -left-32 h-[26rem] w-[46rem] rounded-full bg-white/45 blur-3xl dark:bg-white/[0.03]" />
      <div className="absolute top-40 -right-40 h-[24rem] w-[40rem] rounded-full bg-white/40 blur-3xl dark:bg-white/[0.03]" />
      <p
        className="absolute inset-x-0 top-[clamp(0.25rem,1.5vw,1.25rem)] text-center text-[clamp(6rem,25vw,24rem)] leading-[0.8] font-semibold tracking-[-0.07em]"
        style={{ color: 'var(--wordmark)' }}
      >
        cairn
      </p>
    </div>
  )
}
