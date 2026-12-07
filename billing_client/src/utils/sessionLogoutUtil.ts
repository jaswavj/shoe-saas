export const clearSessionLogoutArtifacts = (): void => {
  try {
    ['token', 'expireTime'].forEach((key) => {
      sessionStorage.removeItem(key);
    });
    localStorage.removeItem('expireTime');
  } catch {
    /* sessionStorage can throw in some Electron / private-mode cases */
  }
};
