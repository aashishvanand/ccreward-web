import { permanentRedirect } from 'next/navigation';

export const metadata = {
  robots: 'noindex',
};

// /howto has no content of its own. In-app links (the footer) point straight at the
// visitor's region guide; this server redirect catches old and external links.
export default function HowToRedirect() {
  permanentRedirect('/in/howto');
}
