export type HubDestination = 'BoxOffice' | 'Reviews' | 'WeeklyChart' | 'Awards' | 'Festivals';

interface HubPage {
  tab: HubDestination;
  label: string;
  description: string;
}

const HUB_PAGES: HubPage[] = [
  { tab: 'BoxOffice', label: 'All-Time Box Office', description: 'Every released film across the industry, ranked by total gross.' },
  { tab: 'Reviews', label: 'All-Time Reviews', description: 'Every reviewed film, ranked by critical score.' },
  { tab: 'WeeklyChart', label: 'Weekly Box Office Chart', description: "This week's top earners still playing in theaters." },
  { tab: 'Awards', label: 'Awards Shows', description: 'The Indie Awards, Blockbuster Awards, and Golden Reels.' },
  { tab: 'Festivals', label: 'Festivals', description: 'The five yearly festivals and their premieres.' }
];

interface HubTabProps {
  onNavigate: (tab: HubDestination) => void;
}

export function HubTab({ onNavigate }: HubTabProps) {
  return (
    <div className="hub-grid">
      {HUB_PAGES.map((page) => (
        <button key={page.tab} type="button" className="hub-card" onClick={() => onNavigate(page.tab)}>
          <h3>{page.label}</h3>
          <p>{page.description}</p>
        </button>
      ))}
    </div>
  );
}
