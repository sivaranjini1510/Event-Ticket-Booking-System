import { createHash } from 'node:crypto';

// bcrypt ignores bytes after 72; hash to fixed-length text first so distinct
// valid passwords up to the API's 64-character limit remain distinct.
export function bcryptPasswordInput(password) {
  return createHash('sha256').update(password, 'utf8').digest('base64');
}
