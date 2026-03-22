import './globals.css';
import { ToastProvider } from '@/components/ui/toast';
import { CommandPalette } from '@/components/ui/command-palette';
import { KeyboardShortcutsDialog } from '@/components/ui/keyboard-shortcuts-dialog';

export const metadata = {
  title: 'Sales Task Manager',
  description: 'Internal sales task management tool',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <a href="#main-content" className="skip-link focus-ring">
          Skip to content
        </a>
        <ToastProvider>
          <CommandPalette />
          <KeyboardShortcutsDialog />
          <div id="main-content">
            {children}
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}
