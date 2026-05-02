export function SiteFooter() {
  return (
    <footer className="py-20 px-6 max-w-7xl mx-auto">
      <div className="grid md:grid-cols-4 gap-12 border-t border-primary/10 pt-12">
        <div>
          <div className="label-caps text-primary">Organization</div>
          <div className="text-lg font-black uppercase mt-1 text-primary">
            CodeShield IDE
          </div>
          <p className="mt-4 text-xs opacity-40 text-primary leading-relaxed font-medium">
            Mission critical security for modern engineering teams. Stockholm,
            Sweden.
          </p>
        </div>
        {[
          { title: "Curator", items: ["Marcus V. Arkhé", "Digital Folio"] },
          { title: "Location", items: ["Stockholm", "New York"] },
          { title: "Typography", items: ["Inter", "Neue Haas Grotesk"] },
        ].map((col) => (
          <div key={col.title}>
            <div className="label-caps text-primary">{col.title}</div>
            <ul className="mt-2 space-y-1">
              {col.items.map((item) => (
                <li
                  key={item}
                  className="text-xs font-black uppercase text-primary/40"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-20 flex flex-col sm:flex-row justify-between gap-4 text-[10px] font-bold uppercase tracking-[0.2em] opacity-20 text-primary">
        <p>© 2026 CodeShield IDE Technologies Inc.</p>
        <p>All Systems Operational</p>
      </div>
    </footer>
  );
}
