export const admissionsAdmin = '招办';

export function isPlatformAdmin(name) {
  return name === 'zac' || name === admissionsAdmin;
}
