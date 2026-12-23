/**
 * 通用字段校验：对象必填字段均为非空字符串，否则抛错
 */
function requiredFields(obj, fields) {
  if (!obj || typeof obj !== 'object') throw new Error('invalid_object');
  for (const k of fields) {
    if (typeof obj[k] !== 'string' || !obj[k].trim()) throw new Error('field_' + k);
  }
  return obj;
}

module.exports = { requiredFields };
