// Loading placeholders shaped like the content they stand for, so the page does not jump when it arrives.
// Each one is a single status region with a spoken label; the shapes themselves are hidden from screen readers.

function Bar({ width, className = "" }) {
  return <span className={`skeleton skeleton--bar ${className}`} style={width ? { width } : undefined} />;
}

function CardSkeleton() {
  return (
    <div className="template-card">
      <span className="skeleton skeleton--art" />
      <div className="template-card__info">
        <Bar width="42%" />
        <Bar width="78%" className="skeleton--title" />
        <Bar width="50%" />
        <div className="template-card__actions">
          <span className="skeleton skeleton--button" />
          <span className="skeleton skeleton--button" />
        </div>
      </div>
    </div>
  );
}

export function TemplateGridSkeleton({ count = 8, label = "Memuat template…", toolbar = false }) {
  return (
    <section className="shell catalog-section" role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">
        <Bar width="min(420px, 70%)" className="skeleton--heading" />
        {toolbar && (
          <div className="skeleton-toolbar">
            <span className="skeleton skeleton--field" />
            <div className="skeleton-toolbar__chips">
              {[64, 88, 76, 92].map((width) => <span key={width} className="skeleton skeleton--chip" style={{ width }} />)}
            </div>
          </div>
        )}
        <div className="template-grid">
          {Array.from({ length: count }, (_, index) => <CardSkeleton key={index} />)}
        </div>
      </div>
    </section>
  );
}

export function TemplateDetailSkeleton() {
  return (
    <div role="status" className="detail-skeleton">
      <span className="sr-only">Menyiapkan detail template…</span>
      <div className="detail-layout" aria-hidden="true">
        <div className="detail-gallery">
          <div className="detail-gallery__controls skeleton-controls">
            {[0, 1, 2].map((index) => <span key={index} className="skeleton skeleton--control" />)}
          </div>
          <div className="detail-gallery__stage"><span className="skeleton skeleton--art skeleton--rounded" /></div>
        </div>
        <div className="detail-intro">
          <Bar width="30%" />
          <Bar width="85%" className="skeleton--display" />
          <Bar width="40%" className="skeleton--title" />
        </div>
        <div className="detail-copy">
          <Bar width="92%" />
          <Bar width="80%" />
          <Bar width="60%" />
          <span className="skeleton skeleton--button skeleton--wide" />
        </div>
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 3, label = "Memuat…", media = true }) {
  return (
    <div className="list-skeleton" role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="list-skeleton__row" aria-hidden="true">
          {media && <span className="skeleton list-skeleton__media" />}
          <div className="list-skeleton__text">
            <Bar width="58%" className="skeleton--title" />
            <Bar width="36%" />
            <Bar width="24%" />
          </div>
        </div>
      ))}
    </div>
  );
}
