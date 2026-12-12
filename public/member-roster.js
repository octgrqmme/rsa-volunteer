const editableRoles = new Set(['lead', 'secretary', 'member', 'viewer', 'advisor']);
export const secretaryScopes = ['evaluation','aar','receipts','tasks'];

export function memberRosterUpdate(previous, input, departments) {
  if (!previous?.id) throw new Error('ไม่พบบัญชีสมาชิก กรุณาโหลดหน้าใหม่');
  const name = String(input.name ?? '').trim();
  if (name.length < 2 || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new Error('ชื่อในทีมต้องมี 2–100 ตัวอักษร');
  }
  if (input.email != null && String(input.email).trim().toLowerCase() !== previous.email.toLowerCase()) {
    throw new Error('อีเมลผูกกับบัญชีเข้าสู่ระบบ จึงแก้จากหน้านี้ไม่ได้');
  }
  const department = String(input.department ?? '');
  if (department && !departments.some(item => item.id === department && !item.archived)) {
    throw new Error('กรุณาเลือกฝ่ายที่ยังใช้งานอยู่');
  }
  const role = input.role || previous.role;
  if (previous.role === 'owner' && role !== 'owner') {
    throw new Error('ไม่สามารถเปลี่ยนบทบาทเจ้าของระบบจากหน้านี้');
  }
  if (previous.role !== 'owner' && !editableRoles.has(role)) {
    throw new Error('บทบาทสมาชิกไม่ถูกต้อง');
  }
  const permissions = role === 'secretary'
    ? Object.fromEntries(secretaryScopes.map(scope => [scope, input[`secretary_${scope}`] === true || input[`secretary_${scope}`] === 'on']))
    : {};
  return {display_name: name, department_id: department || null, role, permissions};
}
