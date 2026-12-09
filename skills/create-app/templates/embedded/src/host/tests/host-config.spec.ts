import { describe, expect, it } from 'vitest';

import { parseHostOrigin, readHostQuery } from '../host-config';

describe('readHostQuery', () => {
  it('reads the parameters DIAL Chat appends', () => {
    const query = readHostQuery(
      '?applicationName=My%20App&id=applications%2Fbucket%2Fapp&theme=dark' +
        '&authProvider=keycloak&applicationCredentials=true&externalServiceLogin=false',
    );

    expect(query).toEqual({
      applicationName: 'My App',
      applicationId: 'applications/bucket/app',
      themeId: 'dark',
      authProvider: 'keycloak',
      canRequestApplicationCredentials: true,
      canRequestExternalServiceLogin: false,
    });
  });

  it('treats every parameter as optional', () => {
    expect(readHostQuery('')).toEqual({
      canRequestApplicationCredentials: false,
      canRequestExternalServiceLogin: false,
    });
  });
});

describe('parseHostOrigin', () => {
  it('normalizes a URL to its origin', () => {
    expect(parseHostOrigin(' https://chat.example.com/path/ ')).toBe(
      'https://chat.example.com',
    );
  });

  it.each([undefined, '', '*', 'chat.example.com', 'javascript:alert(1)'])(
    'rejects %s',
    (value) => {
      expect(parseHostOrigin(value)).toBeUndefined();
    },
  );
});
