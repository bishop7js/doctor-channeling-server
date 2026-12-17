export const logInfo = (message: string): void => {
  // eslint-disable-next-line no-console
  console.log(message);
};

export const logError = (message: string, error?: unknown): void => {
  // eslint-disable-next-line no-console
  console.error(message, error);
};
