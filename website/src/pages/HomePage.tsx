import { useRef } from 'react';
import { Header } from '../components/Header';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { FeaturesSection } from '../components/FeaturesSection';
import { ArchitectureSection } from '../components/ArchitectureSection';
import { Footer } from '../components/Footer';
import { useExtensionStatus } from '../hooks/useExtensionStatus';
import { useVideoLauncher } from '../hooks/useVideoLauncher';

export function HomePage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { status: extensionStatus } = useExtensionStatus();
  const launcher = useVideoLauncher(extensionStatus);

  const focusLauncher = () => {
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => inputRef.current?.focus(), 250);
  };

  return (
    <>
      <Header onFocusLauncher={focusLauncher} />
      <main>
        <Hero
          inputRef={inputRef}
          urlInput={launcher.urlInput}
          validation={launcher.validation}
          isLaunching={launcher.isLaunching}
          feedback={launcher.feedback}
          extensionStatus={extensionStatus}
          onUrlChange={launcher.handleChange}
          onLaunch={launcher.launch}
          onSampleSelect={launcher.setSampleUrl}
        />
        <HowItWorks />
        <FeaturesSection />
        <ArchitectureSection />
      </main>
      <Footer />
    </>
  );
}
