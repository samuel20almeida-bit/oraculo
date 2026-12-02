/** Símbolo do ORÁCULO: núcleo dourado, duas órbitas e os polos azul e vermelho. */
export function OracleMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="32" cy="32" rx="28" ry="11" stroke="#d9bc75" strokeOpacity=".55" strokeWidth="1.2" transform="rotate(-28 32 32)" />
      <ellipse cx="32" cy="32" rx="28" ry="11" stroke="#d9bc75" strokeOpacity=".55" strokeWidth="1.2" transform="rotate(28 32 32)" />
      <circle cx="32" cy="32" r="5.5" fill="#d9bc75" />
      <circle cx="7.3" cy="45.1" r="2.6" fill="#6c9bff" />
      <circle cx="56.7" cy="45.1" r="2.6" fill="#f0575b" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <OracleMark size={30} />
      <span className="text-[1.05rem] font-medium tracking-[0.32em] text-ivory">ORÁCULO</span>
    </span>
  );
}
