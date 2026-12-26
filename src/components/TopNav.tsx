import { ArrowLeft, GraduationCap, Moon, Palette, Sun } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import type { AppScreen, ThemeMode } from '../types/quiz';

interface TopNavProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenColorPicker: () => void;
  screen: AppScreen;
  onOpenDashboard: () => void;
  onBackOrigin?: () => void;
}

export function TopNav({
  theme,
  onToggleTheme,
  onOpenColorPicker,
  screen,
  onOpenDashboard,
  onBackOrigin,
}: TopNavProps) {
  const isSubScreen = screen !== 'dashboard';

  const handleBackClick = () => {
    if (
      screen === 'quiz' ||
      screen === 'summary' ||
      screen === 'notes' ||
      screen === 'ask'
    ) {
      (onBackOrigin ?? onOpenDashboard)();
    } else {
      onOpenDashboard();
    }
  };

  return (
    <header className="sticky top-0 z-30 h-14 w-full border-b border-ui-border bg-ui-card backdrop-blur-md transition-colors">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        {/* Left: Brand on Dashboard OR "← Back to Dashboard" on Full-Screen Sections */}
        {isSubScreen ? (
          <button
            type="button"
            onClick={handleBackClick}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-ui-border bg-ui-subtle px-3 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent hover:text-ui-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent sm:min-h-[42px] sm:px-3.5 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0 text-ui-accent-text" />
            <span>Back to Dashboard</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenDashboard}
            className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent"
          >
            <GraduationCap className="h-6 w-6 shrink-0 text-ui-accent-text" />
            <span className="font-display truncate text-lg font-bold tracking-tight whitespace-nowrap text-ui-text sm:text-xl">
              S Entrance Quiz
            </span>
          </button>
        )}

        {/* Right: PWA Install + Color Theme Picker + Dark/Light Toggle */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenColorPicker}
            aria-label="Adjust interface color theme"
            title="Adjust interface color"
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-2.5 text-xs font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent sm:min-h-[42px]"
          >
            <Palette className="h-4 w-4 text-ui-accent-text" />
            <span className="hidden sm:inline">Colors</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-2.5 text-xs font-medium whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent sm:min-h-[42px]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-ui-accent-text" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-ui-muted" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
