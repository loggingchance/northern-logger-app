// Run: node tests/log-rules.test.js
// Exercise the actual functions embedded in index.html, not a copy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = src.indexOf('function logBF(');
const end = src.indexOf('// LOG RULE CONVERSIONS', start);
assert(start >= 0 && end > start);
const doc = {
  'lv-dia': {value: '14'}, 'lv-len': {value: '16'}, 'lv-result': {},
  'lv-mbf': {}, 'lv-rule-disp': {},
  'lp-dia': {value: '14'}, 'lp-len': {value: '16'},
  'lp-rule1': {value: 'Intl'}, 'lp-rule2': {value: 'Scribner'},
  'lp-price1': {value: '650'}, 'lp-price2': {value: '550'}, 'lp-tbody': {}
};
const calc = new Function('document', 'lvRule',
  src.slice(start, end) + '; return {logBF,calcLogVol,calcLogPrices};'
)({getElementById: id => doc[id]}, 'Intl');
const near = (actual, expected, tolerance = 1e-6) =>
  assert(Math.abs(actual - expected) <= tolerance, `${actual} not within ${tolerance} of ${expected}`);
// USFS FSH 2409.12a, sec. 51.36 has the integrated International 1/4-in expression.
// Cross-check with independent 4-foot sum where length is a multiple of four:
// USDA research report https://research.fs.usda.gov/download/treesearch/18869.pdf#page=43.
// Estimate keeps full precision and does not claim to duplicate all rounded scale-stick tables.
for (const d of [5,6,8,10,12,14,15,16,20,24,30]) {
  for (const L of [8,12,16,20,24,28,32]) {
    let sectionSum = 0;
    for (let i = 0; i < L / 4; i++) {
      const x = d + 0.5 * i;
      sectionSum += (0.22 * x * x - 0.71 * x) * 0.904762;
    }
    near(calc.logBF('Intl', d, L), sectionSum, 0.02);
  }
}
// Purdue FNR-191 p. 2 prints higher-precision integrated coefficients;
// use Horner form to verify odd and fractional lengths, including >20-foot estimates.
for (const d of [5,8,14,14.5,20,30]) {
  for (const L of [8,8.5,9,10,12.5,15,16,17,20,21,26.75,32]) {
    const expected = L * (0.04976191 * d*d +
      (0.006220239 * d - 0.01159226) * L -
      0.1854762 * d + 0.0002591767 * L*L + 0.04222222);
    near(calc.logBF('Intl', d, L), expected, 0.02);
  }
}
// Missouri Extension G5050 table 3 lists nominal volumes rounded to 5 bf.
// Allow one 5-bf table increment of discrepancy because the displayed
// gross formula estimate is intentionally not rounded to a table cell.
const nominal = [
  [8,[15,20,25,35,40]], [10,[30,35,45,55,65]], [12,[45,55,70,85,95]],
  [14,[65,80,100,115,135]], [15,[75,95,115,135,160]],
  [16,[85,110,130,155,180]], [18,[110,140,170,200,230]],
  [20,[135,175,210,250,290]], [24,[205,255,310,370,425]]
];
for (const [d, row] of nominal) {
  row.forEach((bf, i) => near(calc.logBF('Intl',d,8 + 2*i),bf,5));
}
// Cross-check the 8–20 ft whole-foot lengths in the USFS National Forest
// Log Scaling Handbook (FSH 2409.11, Appendix 8, pp. A-48 and A-49).
// The printed table isn't identical to the continuous equation: e.g. 20 in,
// 15 ft is 275 bf in Appendix 8 vs ~269.82 here. This is an estimate;
// allow a 6-bf comparison tolerance, not an assertion of exact sale scale.
const usfsTable = [
  [16,[85,95,110,120,130,145,155,170,180,195,205,220,235]],
  [17,[95,110,125,135,150,165,180,190,205,220,235,250,265]],
  [18,[110,125,140,155,170,185,200,215,230,250,265,280,295]],
  [20,[135,155,175,195,210,230,250,275,290,310,335,350,375]],
  [22,[170,190,215,235,260,285,305,330,355,380,405,430,455]],
  [24,[205,230,255,285,310,340,370,395,425,455,485,515,545]]
];
for (const [d, row] of usfsTable) {
  row.forEach((bf,i) => near(calc.logBF('Intl',d,8+i),bf,6));
}
const checks = [
  [14, 16, 135.568352, '136', '0.136', '88.12'],
  [15, 16, 157.282624, '157', '0.157', '102.23'],
  [16, 16, 180.58928, '181', '0.181', '117.38']
];
for (const [d, L, raw, bf, mbf, price] of checks) {
  doc['lv-dia'].value = doc['lp-dia'].value = String(d);
  doc['lv-len'].value = doc['lp-len'].value = String(L);
  near(calc.logBF('Intl',d,L),raw,0.00002);
  calc.calcLogVol(); calc.calcLogPrices();
  assert.equal(doc['lv-result'].textContent,bf);
  assert.equal(doc['lv-mbf'].textContent,mbf);
  assert(doc['lp-tbody'].innerHTML.includes(`<td>Intl ¼"</td><td>${bf}</td><td>${mbf}</td><td>$${price}</td>`));
}
for (const bad of [0,-1,'',NaN]) {
  assert.equal(calc.logBF('Intl',bad,16),0);
  assert.equal(calc.logBF('Intl',14,bad),0);
}
for (const [d,L] of [[5,8],[12,16],[14,16],[20,20],[30,32]]) {
  near(calc.logBF('Doyle',d,L),(d-4)**2*L/16);
  near(calc.logBF('Scribner',d,L),Math.max(0,(.79*d*d-2*d-4)*L/16));
  near(calc.logBF('Vermont',d,L),Math.round(d)**2*L/24);
}
// USFS GTR NRS-43, SOLVE Appendix 4 Vermont Log Rule Footage table (p. 47
// PDF): constant-diameter estimate matches whole-inch, whole-bf examples.
// For logs longer than 12 ft, statutory scale requires actual measurements
// of each section: the app only takes a small-end diameter.
const vermontTable = [
  [8,[21,27,32,37,43]],[9,[27,34,41,47,54]],
  [10,[33,42,50,58,67]],[11,[40,50,61,71,81]],
  [12,[48,60,72,84,96]],[13,[56,70,85,99,113]],
  [14,[65,82,98,114,131]],[15,[75,94,113,131,150]],
  [16,[85,107,128,149,171]],[17,[96,120,145,169,193]],
  [18,[108,135,162,189,216]],[19,[120,150,181,211,241]],
  [20,[133,167,200,233,267]],[21,[147,184,221,257,294]],
  [22,[161,202,242,282,323]],[23,[176,220,265,309,353]],
  [24,[192,240,288,336,384]],[25,[208,260,313,365,417]],
  [26,[225,282,338,394,451]]
];
for (const [d,row] of vermontTable) {
  row.forEach((bf,i) => assert.equal(Math.round(calc.logBF('Vermont',d,8+2*i)),bf));
}
// Single segment proportional length, odd/fractional lengths, and documented
// half-inch estimate convention (not a claim about statutory tie-breaking).
for (const [d,L,expected] of [[14,12,98],[14.49,12,98],[14.5,12,112.5],
 [14.51,12,112.5],[12,8.5,51],[14,16,130.66666666666666],[16,32,341.3333333333333]]) {
  near(calc.logBF('Vermont',d,L),expected);
}
const vtCalc = new Function('document','lvRule',
  src.slice(start,end) + '; return {calcLogVol,calcLogPrices};'
)({getElementById:id=>doc[id]},'Vermont');
doc['lv-dia'].value = doc['lp-dia'].value = '14';
doc['lv-len'].value = doc['lp-len'].value = '12';
doc['lp-rule1'].value = 'Vermont';
vtCalc.calcLogVol(); vtCalc.calcLogPrices();
assert.equal(doc['lv-result'].textContent,'98');
assert.equal(doc['lv-mbf'].textContent,'0.098');
assert(doc['lp-tbody'].innerHTML.includes('<td>Vermont</td><td>98</td><td>0.098</td><td>$63.70</td>'));
console.log('PASS: International section matrix, odd/fractional-length formula, independent tables, both calculators, invalid inputs, Vermont rule estimates, and unchanged Doyle/Scribner formulas.');
