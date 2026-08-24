import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'CarePulse - Healthcare Appointment & Follow-up Manager',
  description: 'Enterprise healthcare booking platform with AI symptom summaries, double-booking locks, and medication reminders.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full bg-slate-50">
      <body className={`${inter.className} min-h-full flex flex-col text-slate-800 antialiased`}>
        <AuthProvider>
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {children}
          </main>
          <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 py-6 text-xs text-center">
            <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row justify-between items-center gap-2">
              <p>&copy; {new Date().getFullYear()} CarePulse Healthcare Platform. Built for Production Evaluation.</p>
              <div className="flex gap-4">
                <span>Atomic Concurrency Engine</span>
                <span>&bull;</span>
                <span>AI Fallback Engine</span>
                <span>&bull;</span>
                <span>Google Calendar API</span>
              </div>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
