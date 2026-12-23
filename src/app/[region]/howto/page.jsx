import HowToClient from './HowToClient';

// Unknown regions (/us/howto, /IN/top-cards) are 404s, not duplicate pages
export const dynamicParams = false;

export async function generateStaticParams() {
  return [
    { region: 'in' },
    { region: 'sg' },
  ];
}

export async function generateMetadata({ params }) {
  const { region } = await params;
  const countryName = region === 'sg' ? 'Singapore' : 'India';

  return {
    title: `How To Guide - ${countryName}`,
    description: `Comprehensive guides for using the ccreward app in ${countryName}. Step-by-step tutorials for iOS, Android, and web.`,
    alternates: {
      canonical: `https://ccreward.app/${region}/howto`,
      languages: {
        'en-IN': 'https://ccreward.app/in/howto',
        'en-SG': 'https://ccreward.app/sg/howto',
      },
    },
  };
}

async function fetchGuides(region) {
  const platforms = ['ios', 'android', 'web'];
  const guides = {};

  await Promise.all(
    platforms.map(async (platform) => {
      try {
        // Fetched once at build: the page is prerendered into Static Assets, so a revalidate
        // option would do nothing. HowToGuide fetches the current JSON again in the browser,
        // so visitors see guide edits straight away; only the crawled HTML waits for a deploy.
        const response = await fetch(
          `https://files.ccreward.app/guides/${region}/${platform}-guides.json`
        );
        if (response.ok) {
          guides[platform] = await response.json();
        } else {
          guides[platform] = { platform, topics: [] };
        }
      } catch (err) {
        console.error(`Error loading ${platform} guides:`, err);
        guides[platform] = { platform, topics: [] };
      }
    })
  );

  return guides;
}

export default async function HowToPage({ params }) {
  const { region } = await params;
  const guidesData = await fetchGuides(region);

  return <HowToClient initialGuidesData={guidesData} />;
}
