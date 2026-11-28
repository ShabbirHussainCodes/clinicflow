/** The title band at the top of inner pages: a label, the page title and one plain sentence. */
export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="border-b border-sand-200 bg-[linear-gradient(180deg,var(--color-sage-50),var(--color-paper))]">
      <div className="container-page py-12 sm:py-16">
        <p className="eyebrow mb-4">{eyebrow}</p>
        <h1 className="max-w-3xl text-[2.25rem] font-bold tracking-[-0.03em] sm:text-[3.25rem]">
          {title}
        </h1>
        {description ? (
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-700">{description}</p>
        ) : null}
      </div>
    </header>
  );
}
