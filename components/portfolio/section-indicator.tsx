const sections = [
  { label: 'Profile', number: '01' },
  { label: 'Journey', number: '02' },
  { label: 'Skills', number: '03' },
  { label: 'Projects', number: '04' },
];

export function SectionIndicator({
  current,
  disabled,
  onNavigate,
}: {
  current: number;
  disabled: boolean;
  onNavigate: (index: number) => void;
}) {
  return (
    <nav className="section-indicator" aria-label="Portfolio chapters">
      {sections.map((section, index) => (
        <div className="indicator-item" key={section.label}>
          <button
            type="button"
            className={current === index ? 'active' : ''}
            aria-current={current === index ? 'page' : undefined}
            aria-label={`Go to ${section.label}`}
            disabled={disabled}
            onClick={() => onNavigate(index)}
          >
            <em>{section.label}</em>
            <span>{section.number}</span>
            <b className="indicator-tick" aria-hidden="true" />
          </button>
          {index < sections.length - 1 ? <i aria-hidden="true" /> : null}
        </div>
      ))}
    </nav>
  );
}
