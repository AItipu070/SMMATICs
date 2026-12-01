import { ArrowUpRight } from 'lucide-react';
import { DEPARTMENTS } from '../lib/format';
import type { DepartmentId, Product } from '../types';

interface DepartmentShowcaseProps {
  products: Product[];
  activeDepartment: DepartmentId | 'all';
  onSelectDepartment: (dept: DepartmentId) => void;
}

export function DepartmentShowcase({
  products,
  activeDepartment,
  onSelectDepartment,
}: DepartmentShowcaseProps) {
  const handleSelect = (deptId: DepartmentId) => {
    onSelectDepartment(deptId);
    const catalog = document.getElementById('catalog');
    if (catalog) {
      catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="max-w-[1360px] mx-auto px-4 sm:px-8 pt-16 pb-14 border-b border-[#E5E1DA]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
        <div>
          <p className="text-[13px] text-[#6B7280] mb-1.5">
            Four Disciplines · Small-Batch Provenance
          </p>
          <h2 className="font-serif text-[28px] sm:text-[34px] font-normal text-[#0B0D11] leading-tight">
            The Four Ateliers
          </h2>
        </div>
        <p className="text-[14px] text-[#6B7280] max-w-md leading-relaxed">
          Every department shares a single material vocabulary—honed stone,
          burnished brass, and unbleached natural fibers.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {DEPARTMENTS.map((dept) => {
          const pieceCount = products.filter((p) => p.department === dept.id).length;
          const isSelected = activeDepartment === dept.id;

          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => handleSelect(dept.id)}
              className={`group text-left bg-[#FFFFFF] border transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A253] ${
                isSelected
                  ? 'border-[#C8A253]'
                  : 'border-[#E5E1DA] hover:border-[#0B0D11]/35'
              }`}
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[#EFECE5]">
                <img
                  src={dept.imageUrl}
                  alt={`${dept.name} — ${dept.categoryLabel}`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,13,17,0) 55%, rgba(11,13,17,0.45) 100%)',
                  }}
                />
                <span className="absolute bottom-3 left-3.5 text-[11px] font-mono text-[#F9F8F5]/90 tabular-nums">
                  {dept.index} · {pieceCount} {pieceCount === 1 ? 'Piece' : 'Pieces'}
                </span>
              </div>

              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] text-[#6B7280]">
                    {dept.categoryLabel}
                  </span>
                  <ArrowUpRight
                    className="w-4 h-4 text-[#6B7280] group-hover:text-[#C8A253] transition-colors duration-200"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-1 font-serif text-[21px] font-normal text-[#0B0D11]">
                  {dept.name}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-[#6B7280] line-clamp-2">
                  {dept.tagline}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
