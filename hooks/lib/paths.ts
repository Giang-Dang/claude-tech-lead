const BACKSLASH = /\\/g
const DRIVE_MOUNTS: readonly RegExp[] = [/^\/mnt\/([a-z])(\/|$)/, /^\/cygdrive\/([a-z])(\/|$)/, /^\/([a-z])(\/|$)/]
const DRIVE_ROOT = /^[a-z]:$/
const VARIABLE_MARKS = /[$%`*?]/
const POSIX_ROOT = '/'

const resolvedSegments = (segments: readonly string[]): string[] => {
  const kept: string[] = []
  for (const segment of segments) {
    if (segment === '..') {
      kept.pop()
    } else if (segment !== '' && segment !== '.') {
      kept.push(segment)
    }
  }
  return kept
}

const withDriveMount = (path: string): string => {
  const mount = DRIVE_MOUNTS.find(pattern => pattern.test(path))
  return mount === undefined ? path : path.replace(mount, '$1:/')
}

export const normalizePath = (raw: string): string | undefined => {
  if (VARIABLE_MARKS.test(raw)) {
    return undefined
  }
  const slashed = withDriveMount(raw.trim().replace(BACKSLASH, '/').toLowerCase())
  const [first = '', ...rest] = slashed.split('/')
  if (DRIVE_ROOT.test(first)) {
    return [first, ...resolvedSegments(rest)].join('/')
  }
  return slashed.startsWith(POSIX_ROOT) ? `${POSIX_ROOT}${resolvedSegments(rest).join('/')}` : undefined
}

export const isSamePath = (left: string, right: string): boolean =>
  (normalizePath(left) ?? left) === (normalizePath(right) ?? right)

const isPosix = (normalPath: string): boolean => normalPath.startsWith(POSIX_ROOT)

export const isUnderRoot = (path: string, root: string): boolean | undefined => {
  const normalPath = normalizePath(path)
  const normalRoot = normalizePath(root)
  if (normalPath === undefined || normalRoot === undefined || isPosix(normalPath) !== isPosix(normalRoot)) {
    return undefined
  }
  return normalPath === normalRoot || normalPath.startsWith(`${normalRoot}/`)
}
