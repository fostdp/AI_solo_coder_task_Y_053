const Thermodynamics = require('../public/thermodynamics.js');

console.log('🧪 热力学计算测试套件\n');

let passed = 0;
let failed = 0;

function assert(condition, message) {
    if (condition) {
        console.log(`✅ ${message}`);
        passed++;
    } else {
        console.log(`❌ ${message}`);
        failed++;
    }
}

function approxEqual(a, b, tolerance = 0.01) {
    return Math.abs(a - b) < tolerance;
}

console.log('📋 测试1: 露点温度计算验证\n');

const testCases1 = [
    { temp: 20, humidity: 50, expectedDewPoint: 9.3 },
    { temp: 25, humidity: 60, expectedDewPoint: 16.7 },
    { temp: 30, humidity: 80, expectedDewPoint: 26.2 },
    { temp: 15, humidity: 100, expectedDewPoint: 15.0 }
];

testCases1.forEach((test, i) => {
    const dewPoint = Thermodynamics.calculateDewPoint(test.temp, test.humidity);
    const result = approxEqual(dewPoint, test.expectedDewPoint, 1.0);
    assert(result, 
        `测试用例${i+1}: T=${test.temp}°C, RH=${test.humidity}% → 露点≈${dewPoint.toFixed(2)}°C (预期≈${test.expectedDewPoint}°C)`);
});

console.log('\n📋 测试2: 湿度达到露点时成核概率验证\n');

const surfaceTemp = 15;
const dewPoint1 = Thermodynamics.calculateDewPoint(20, 40);
const nucleationProb1 = Thermodynamics.calculateNucleationProbability(surfaceTemp, dewPoint1, 100);
assert(nucleationProb1 === 0, 
    `湿度未达露点: Td=${dewPoint1.toFixed(2)}°C < Ts=${surfaceTemp}°C → 成核概率=0 ✓`);

const dewPoint2 = Thermodynamics.calculateDewPoint(20, 95);
const nucleationProb2 = Thermodynamics.calculateNucleationProbability(surfaceTemp, dewPoint2, 100);
assert(nucleationProb2 > 0, 
    `湿度达露点: Td=${dewPoint2.toFixed(2)}°C > Ts=${surfaceTemp}°C → 成核概率=${(nucleationProb2*100).toFixed(1)}% > 0 ✓`);

const tempDiff = dewPoint2 - surfaceTemp;
const expectedProb = Math.min(tempDiff / 10, 1);
assert(approxEqual(nucleationProb2, expectedProb, 0.01),
    `成核概率公式验证: 计算值=${nucleationProb2.toFixed(4)}, 预期值=${expectedProb.toFixed(4)} ✓`);

console.log('\n📋 测试3: 道尔顿蒸发公式验证\n');

console.log('道尔顿蒸发公式: E ∝ (e_s - e_a) · f(u)');
console.log('本实现简化版本: E ∝ (T_surface - T_dew) · 表面积 · 速率参数\n');

const baseDropletSize = 10;
const baseSurfaceTemp = 30;
const baseDewPoint = 20;
const baseEvapRate = Thermodynamics.calculateEvaporationRate(
    baseDropletSize, baseSurfaceTemp, baseDewPoint, 100
);

const tempDiff1 = baseSurfaceTemp - baseDewPoint;
const tempDiff2 = tempDiff1 * 2;
const evapRate2 = Thermodynamics.calculateEvaporationRate(
    baseDropletSize, baseSurfaceTemp + 5, baseDewPoint, 100
);

assert(evapRate2 > baseEvapRate,
    `温差越大蒸发越快: ΔT=${tempDiff1}→${tempDiff1+5}, 蒸发速率=${baseEvapRate.toFixed(4)}→${evapRate2.toFixed(4)} ✓`);

const doubleSizeEvap = Thermodynamics.calculateEvaporationRate(
    baseDropletSize * 2, baseSurfaceTemp, baseDewPoint, 100
);

const expectedAreaRatio = 4;
const actualRatio = doubleSizeEvap / baseEvapRate;
assert(approxEqual(actualRatio, expectedAreaRatio, 0.1),
    `蒸发速率与表面积成正比: 直径×2 → 面积×4 → 蒸发速率×${actualRatio.toFixed(2)} (预期≈4.0) ✓`);

const halfParamEvap = Thermodynamics.calculateEvaporationRate(
    baseDropletSize, baseSurfaceTemp, baseDewPoint, 50
);
assert(approxEqual(halfParamEvap / baseEvapRate, 0.5, 0.01),
    `蒸发速率与速率参数成正比: 参数100→50, 蒸发速率×0.5 ✓`);

console.log('\n📋 测试4: 饱和蒸气压计算 (Tetens公式)\n');

const vaporPressure20 = Thermodynamics.calculateSaturationVaporPressure(20);
const vaporPressure30 = Thermodynamics.calculateSaturationVaporPressure(30);
assert(vaporPressure30 > vaporPressure20,
    `温度升高饱和蒸气压增大: 20°C→${vaporPressure20.toFixed(2)}hPa, 30°C→${vaporPressure30.toFixed(2)}hPa ✓`);

const expectedVP20 = 23.39;
assert(approxEqual(vaporPressure20, expectedVP20, 1.0),
    `20°C饱和蒸气压验证: 计算值=${vaporPressure20.toFixed(2)}hPa, 标准值≈${expectedVP20}hPa ✓`);

console.log('\n📋 测试5: 合并后蒸发抑制机制验证\n');

const evapFreshMerge = Thermodynamics.calculateEvaporationRate(10, 30, 20, 100, 0);
const evapAfterRecovery = Thermodynamics.calculateEvaporationRate(10, 30, 20, 100, 100);
assert(evapFreshMerge < evapAfterRecovery,
    `合并后蒸发抑制: 刚合并蒸发速率=${evapFreshMerge.toFixed(4)}, 恢复后=${evapAfterRecovery.toFixed(4)} ✓`);

const evapPartialRecovery = Thermodynamics.calculateEvaporationRate(10, 30, 20, 100, 30);
assert(evapFreshMerge < evapPartialRecovery && evapPartialRecovery < evapAfterRecovery,
    `蒸发抑制逐渐恢复: 0帧→${evapFreshMerge.toFixed(4)} → 30帧→${evapPartialRecovery.toFixed(4)} → 100帧→${evapAfterRecovery.toFixed(4)} ✓`);

console.log('\n' + '='.repeat(60));
console.log(`📊 测试结果: 通过 ${passed}/${passed + failed}`);
if (failed === 0) {
    console.log('🎉 所有热力学计算测试通过！');
} else {
    console.log(`⚠️  有 ${failed} 个测试失败`);
}

module.exports = { passed, failed };
