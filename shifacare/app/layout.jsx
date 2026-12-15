import './globals.css';
import { Bricolage_Grotesque, Public_Sans } from 'next/font/google';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const body = Public_Sans({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata = {
  title: 'ShifaCare Family Clinic — AI Booking Assistant',
  description: 'Book, reschedule and cancel appointments at ShifaCare Family Clinic, Islamabad.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
