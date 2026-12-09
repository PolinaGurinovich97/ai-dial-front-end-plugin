import {
  Button,
  ButtonVariant,
  LiveRegion,
  LiveRegionElement,
} from '@epam/ai-dial-ui-kit';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { I18nKey } from '../i18n/i18n-keys';

export const App = () => {
  const { t } = useTranslation();
  const [isGreetingVisible, setIsGreetingVisible] = useState(false);

  const handleGreet = () => setIsGreetingVisible(true);

  return (
    <main className="flex size-full flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="dial-h1-text text-primary">{t(I18nKey.AppName)}</h1>
      <p className="dial-body-text text-secondary">
        {t(I18nKey.HomeDescription)}
      </p>
      <Button
        variant={ButtonVariant.Primary}
        label={t(I18nKey.HomeGreet)}
        onClick={handleGreet}
      />
      {/* Always mounted, so the greeting is announced; min-h-6 keeps the layout from shifting. */}
      <LiveRegion
        as={LiveRegionElement.P}
        className="dial-body-text min-h-6 text-primary"
      >
        {isGreetingVisible && t(I18nKey.HomeGreeting)}
      </LiveRegion>
    </main>
  );
};
