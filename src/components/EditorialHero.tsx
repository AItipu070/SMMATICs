import { ArrowRight } from 'lucide-react';

interface EditorialHeroProps {
  onExploreCatalog: () => void;
  onExploreSanctuary: () => void;
}

export function EditorialHero({
  onExploreCatalog,
  onExploreSanctuary,
}: EditorialHeroProps) {
  return (
    <section className="relative bg-[#0B0D11] text-[#F9F8F5] overflow-hidden">
      <div className="relative min-h-[560px] lg:min-h-[650px] flex items-end">
        {/* Full-bleed campaign photograph */}
        <img
          src="/src/assets/images/hero_smmatics_campaign_1796098495785.jpg"
          alt="SMMATICS Autumn/Winter 2026 Milanese salon featuring unlined cashmere outerwear, Calacatta Viola marble vessel, and architectural brushed brass floor lamp"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Measured architectural contrast scrim for guaranteed WCAG AA+ legibility */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(11,13,17,0.86) 0%, rgba(11,13,17,0.56) 48%, rgba(11,13,17,0.18) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,13,17,0.12) 0%, rgba(11,13,17,0.05) 55%, rgba(11,13,17,0.72) 100%)',
          }}
        />

        {/* Editorial Content Container */}
        <div className="relative z-10 w-full max-w-[1360px] mx-auto px-4 sm:px-8 py-16 lg:py-20">
          <div className="max-w-xl">
            <p className="text-[13px] tracking-[0.04em] text-[#DFC48A] mb-4">
              Autumn / Winter 2026 Collection · Milan &amp; Kyoto Atelier
            </p>
            <h1 className="font-serif text-[clamp(2.35rem,4.4vw,3.9rem)] font-normal leading-[1.08] tracking-[-0.015em] text-[#F9F8F5] text-balance">
              Objects of Permanence for Space and Self.
            </h1>
            <p className="mt-5 text-[15px] sm:text-[16px] leading-[1.65] text-[#F9F8F5]/82 max-w-lg tracking-[0.01em]">
              Architectural forms milled in Carrara marble, brushed champagne brass,
              double-faced Mongolian cashmere, and vegetable-tanned Florentine saddle leather.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="h-12 px-7 inline-flex items-center gap-2.5 bg-[#F9F8F5] text-[#0B0D11] text-[14px] font-medium hover:bg-[#DFC48A] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore the Collection</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onExploreSanctuary}
                className="h-12 px-2 inline-flex items-center text-[14px] text-[#F9F8F5]/85 hover:text-[#DFC48A] border-b border-[#F9F8F5]/30 hover:border-[#DFC48A] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View Sanctuary Objects
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
