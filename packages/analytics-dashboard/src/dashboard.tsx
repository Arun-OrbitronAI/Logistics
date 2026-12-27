/**
 * A User's Dashboard. It has no Tabs or Placements yet: it renders the
 * framework root, which `styles.css` is scoped to, around an empty Layout.
 */
export function Dashboard() {
  return (
    <section aria-label="Dashboard" className="ad-root">
      <div className="ad:rounded-ad ad:border ad:border-dashed ad:border-ad-border ad:p-8 ad:text-center">
        <p className="ad:text-sm ad:text-ad-muted-foreground">
          No widgets yet.
        </p>
      </div>
    </section>
  );
}
