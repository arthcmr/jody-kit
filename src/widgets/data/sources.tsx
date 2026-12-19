// Where a widget's data comes from, for its header logo and status dot (WidgetFrame.jsx:31-36 SOURCE).
import { type ReactNode } from 'react';
import { CalendarDays, FileText, Mail } from 'lucide-react';
import { GmailLogo, JodyIcon } from '../../icons/brand';

/** Image URLs for the brand marks the kit does not ship. */
export interface WidgetLogoSources {
  /** Gmail logo (jody-app `brand/gmail.png`). Without it a mail glyph is drawn. */
  gmail?: string;
  /** Jody app icon (jody-app `brand/jody-icon.png`). Without it the drawn chip is used. */
  jody?: string;
}

/** A source's name and its logo at a size. */
export interface WidgetSource {
  name: string;
  logo: (size: number) => ReactNode;
}

/** The source of a renderer: Gmail for inbox, Calendar for timeline and meetings, Drive for files, else Jody. */
export function widgetSource(renderer: string | undefined, logos: WidgetLogoSources = {}): WidgetSource {
  switch (renderer) {
    case 'inbox':
      return {
        name: 'Gmail',
        logo: (s) =>
          logos.gmail ? (
            <GmailLogo src={logos.gmail} size={s} />
          ) : (
            <Mail size={s - 2} aria-hidden className="jk-src-gmail" />
          ),
      };
    case 'timeline':
    case 'meetings':
      return { name: 'Calendar', logo: (s) => <CalendarDays size={s - 2} aria-hidden className="jk-src-calendar" /> };
    case 'files':
      return { name: 'Drive', logo: (s) => <FileText size={s - 2} aria-hidden className="jk-src-drive" /> };
    default:
      return {
        name: 'Jody',
        logo: (s) => (
          <span aria-hidden className="contents">
            <JodyIcon src={logos.jody} size={s} />
          </span>
        ),
      };
  }
}
