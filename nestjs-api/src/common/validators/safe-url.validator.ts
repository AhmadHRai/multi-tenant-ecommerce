import { registerDecorator, ValidationOptions } from 'class-validator';

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}
const SAFE_STATIC_PATH_RE = /^\/static\/[a-zA-Z0-9._/-]+$/;
const SAFE_RELATIVE_URL_RE = /^\/(?!\/)[^\s\\]*$/;
const SAFE_CSS_COLOR_RE =
  /^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla|oklch)\([0-9.,%\s/+-]+\)|transparent|currentColor|inherit)$/i;

export function isSafeMediaUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || hasControlChars(trimmed)) return false;
  if (trimmed.includes('..')) return false;
  if (SAFE_STATIC_PATH_RE.test(trimmed)) {
    return !/\.svg$/i.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (/\.svg$/i.test(parsed.pathname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isSafeHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || hasControlChars(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeRelativeUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || hasControlChars(trimmed)) return false;
  return SAFE_RELATIVE_URL_RE.test(trimmed);
}

export function isSafeCssColor(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64 || hasControlChars(trimmed)) {
    return false;
  }
  return SAFE_CSS_COLOR_RE.test(trimmed);
}

export function IsSafeMediaUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSafeMediaUrl',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a valid /static/ path or http(s) image URL`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          return isSafeMediaUrl(value);
        },
      },
    });
  };
}

export function IsSafeHttpUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSafeHttpUrl',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a valid http(s) URL`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          return isSafeHttpUrl(value);
        },
      },
    });
  };
}

export function IsSafeCssColor(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSafeCssColor',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a valid CSS color value`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          return isSafeCssColor(value);
        },
      },
    });
  };
}
