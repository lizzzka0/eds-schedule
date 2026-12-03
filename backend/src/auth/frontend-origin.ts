export function getFrontendOrigin(): string {
  const isProduction =
    process.env.NODE_ENV === 'production';

  const origin =
    process.env.FRONTEND_ORIGIN ??
    (
      isProduction
        ? ''
        : 'http://localhost:5173'
    );

  if (!origin) {
    throw new Error(
      'Не настроена переменная FRONTEND_ORIGIN',
    );
  }

  const url = new URL(origin);

  if (
    !['http:', 'https:'].includes(
      url.protocol,
    ) ||
    url.origin !== origin ||
    (
      isProduction &&
      url.protocol !== 'https:'
    )
  ) {
    throw new Error(
      'Некорректное значение FRONTEND_ORIGIN',
    );
  }

  return origin;
}
