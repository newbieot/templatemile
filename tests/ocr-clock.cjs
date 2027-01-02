const fs = require('node:fs');
const path = require('node:path');

const modelPolicySource = fs.readFileSync(path.join(__dirname, '../assets/js/ocr-model-policy.js'), 'utf8');
const beforeCutoverOffset = Date.parse('2027-01-02T12:00:00+07:00') - Date.now();

class BeforeOcrCutoverDate extends Date {
  static now() { return Date.now() + beforeCutoverOffset; }
}

module.exports = { modelPolicySource, BeforeOcrCutoverDate };
