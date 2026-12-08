export default function PageHeader({ title, description, children, actions }) {
  return (
    <header className="paw-page-header">
      <div className="paw-page-header-copy">
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children}
      </div>

      {actions && <div className="paw-page-header-actions">{actions}</div>}
    </header>
  );
}
