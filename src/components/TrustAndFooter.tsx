import { Lock } from 'lucide-react';
import { DEPARTMENTS } from '../lib/format';
import type { DepartmentId } from '../types';

interface TrustAndFooterProps {
  onSelectDepartment: (dept: DepartmentId) => void;
  onOpenAdmin: () => void;
}

const HERITAGE_PILLARS = [
  {
    index: '01',
    title: 'Complimentary Express',
    description:
      'Carbon-neutral worldwide courier on acquisitions above $250 with insured signature delivery.',
  },
  {
    index: '02',
    title: 'Small-Batch Provenance',
    description:
      'Numbered runs crafted by partner workshops in Carrara, Florence, Como, Biella, and Kyoto.',
  },
  {
    index: '03',
    title: 'Keepsake Packaging',
    description:
      'Presented in reusable unbleached linen archive boxes finished with brushed brass clasps.',
  },
  {
    index: '04',
    title: '30-Day Private Returns',
    description:
      'Complimentary scheduled courier collection within thirty days for unworn, unused pieces.',
  },
];

export function TrustAndFooter({
  onSelectDepartment,
  onOpenAdmin,
}: TrustAndFooterProps) {
  return (
    <>
      {/* 4-Pillar Trust & Heritage Strip */}
      <section className="border-t border-[#E5E1DA] bg-[#F1EEE8]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0 lg:divide-x lg:divide-[#E5E1DA]">
            {HERITAGE_PILLARS.map((pillar) => (
              <div key={pillar.index} className="lg:px-8 first:lg:pl-0 last:lg:pr-0">
                <span className="font-mono text-[12px] text-[#C8A253]">{pillar.index}</span>
                <h3 className="mt-2 font-serif text-[20px] font-normal text-[#0B0D11]">
                  {pillar.title}
                </h3>
                <p className="mt-2.5 text-[13px] leading-[1.65] text-[#6B7280]">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Architectural Footer */}
      <footer className="bg-[#0B0D11] text-[#F9F8F5] border-t border-white/10">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
            <div className="md:col-span-5">
              <div className="inline-flex items-center gap-2.5">
                <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <rect x="2.5" y="2.5" width="19" height="19" fill="none" stroke="#C8A253" strokeWidth="1.5" />
                  <path d="M7.5 16.5 L12 6.5 L16.5 16.5" fill="none" stroke="#F9F8F5" strokeWidth="1.5" />
                  <line x1="9.2" y1="13" x2="14.8" y2="13" stroke="#C8A253" strokeWidth="1.3" />
                </svg>
                <span className="font-serif text-[20px] tracking-[0.18em]">SMMATICS</span>
              </div>
              <p className="mt-4 text-[13px] leading-[1.7] text-[#F9F8F5]/65 max-w-sm">
                Architectural luxury multi-category atelier dedicated to enduring stone,
                natural fiber, and saddlery objects across four disciplines.
              </p>
            </div>

            <div className="md:col-span-3">
              <p className="text-[12px] font-medium text-[#DFC48A] mb-3.5">Departments</p>
              <ul className="space-y-2.5 text-[13px] text-[#F9F8F5]/75">
                {DEPARTMENTS.map((dept) => (
                  <li key={dept.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDepartment(dept.id);
                        const catalog = document.getElementById('catalog');
                        if (catalog) catalog.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="hover:text-[#DFC48A] transition-colors cursor-pointer"
                    >
                      {dept.name} — {dept.categoryLabel}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4">
              <p className="text-[12px] font-medium text-[#DFC48A] mb-3.5">
                Salons &amp; Governance
              </p>
              <p className="text-[13px] text-[#F9F8F5]/75 leading-relaxed">
                Via Solferino 18, Milan · Nakagyo Ward, Kyoto · Mercer Street, New York
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/15 text-[12px] font-medium text-[#F9F8F5]/85 hover:border-[#C8A253] hover:text-[#DFC48A] transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#C8A253]" aria-hidden="true" />
                  <span>Admin Security &amp; Management Console</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[#F9F8F5]/50">
            <p>© 2026 SMMATICS Atelier. All rights reserved.</p>
            <p>Verified Provenance · Encrypted Checkout · Worldwide White-Glove Courier</p>
          </div>
        </div>
      </footer>
    </>
  );
}
