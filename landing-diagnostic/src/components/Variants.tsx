import type { Report } from "@/lib/types";

export default function Variants({ variants }: { variants: Report["variants"] }) {
  return (
    <div className="variants">
      {variants.map((v, i) => (
        <div key={i} className="variant">
          <div className="variant__lbl">{v.label}</div>
          <div className="variant__title">{v.title}</div>
          <p className="variant__desc">{v.description}</p>
        </div>
      ))}
    </div>
  );
}
