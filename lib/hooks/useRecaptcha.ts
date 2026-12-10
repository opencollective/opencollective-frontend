import React from 'react';

import { getRecaptcha, getRecaptchaSiteKey, loadRecaptcha, unloadRecaptcha } from '../recaptcha';

const useRecaptcha = () => {
  const verify = async (): Promise<string> => {
    const grecaptcha = await getRecaptcha();
    return new Promise(resolve => {
      // `getRecaptcha` resolves once the script is loaded
      grecaptcha!.ready(() => {
        grecaptcha!.execute(getRecaptchaSiteKey()!, { action: 'submit' }).then(resolve);
      });
    });
  };

  React.useEffect(() => {
    loadRecaptcha();
    return () => unloadRecaptcha();
  }, []);

  return { verify };
};

export default useRecaptcha;
