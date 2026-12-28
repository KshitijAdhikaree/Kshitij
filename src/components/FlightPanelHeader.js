export default function FlightPanelHeader({
  title,
  category,
  close,
  closeLabel = "Close",
  sections,
  active,
  select,
}) {
  return (
    <>
      <header>
        {category ? (
          <div>
            <span>{category}</span>
            <h1>{title}</h1>
          </div>
        ) : (
          <h1>{title}</h1>
        )}
        <button aria-label={closeLabel} onClick={close}>
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="m5 5 10 10M15 5 5 15"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>
      {sections && (
        <div className="pref-nav" role="group" aria-label={title + " sections"}>
          {sections.map((name) => (
            <button key={name} aria-pressed={active === name} onClick={() => select(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
