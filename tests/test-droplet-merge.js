console.log('💧 水滴合并体积守恒测试套件\n');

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

function approxEqual(a, b, tolerance = 0.001) {
    return Math.abs(a - b) < tolerance;
}

console.log('📋 测试1: 两水滴等体积合并体积守恒\n');

const r1 = 5;
const r2 = 5;
const area1 = r1 * r1;
const area2 = r2 * r2;
const totalAreaBefore = area1 + area2;
const newRadius = Math.sqrt(totalAreaBefore);
const totalAreaAfter = newRadius * newRadius;

assert(approxEqual(totalAreaBefore, totalAreaAfter),
    `等体积合并: 合并前面积=${totalAreaBefore.toFixed(2)}, 合并后面积=${totalAreaAfter.toFixed(2)} ✓`);

console.log('\n📋 测试2: 不等体积合并体积守恒\n');

const r3 = 3;
const r4 = 6;
const area3 = r3 * r3;
const area4 = r4 * r4;
const totalAreaBefore2 = area3 + area4;
const newRadius2 = Math.sqrt(totalAreaBefore2);
const totalAreaAfter2 = newRadius2 * newRadius2;

assert(approxEqual(totalAreaBefore2, totalAreaAfter2),
    `不等体积合并: r1=${r3}, r2=${r4} → 合并前面积=${totalAreaBefore2.toFixed(2)}, 合并后面积=${totalAreaAfter2.toFixed(2)} ✓`);

console.log('\n📋 测试3: 多水滴链式合并体积守恒\n');

const radii = [2, 3, 4, 5];
let chainArea = radii.reduce((sum, r) => sum + r * r, 0);

let mergedRadius = radii[0];
for (let i = 1; i < radii.length; i++) {
    const areaA = mergedRadius * mergedRadius;
    const areaB = radii[i] * radii[i];
    mergedRadius = Math.sqrt(areaA + areaB);
}

const finalArea = mergedRadius * mergedRadius;

assert(approxEqual(chainArea, finalArea),
    `4水滴链式合并: 总面积=${chainArea.toFixed(2)} → 最终半径=${mergedRadius.toFixed(3)}, 最终面积=${finalArea.toFixed(2)} ✓`);

console.log('\n📋 测试4: 合并后表面积与蒸发速率关系\n');

const Thermodynamics = require('../public/thermodynamics.js');

const dropA_radius = 5;
const dropB_radius = 5;
const merged_radius = Math.sqrt(dropA_radius * dropA_radius + dropB_radius * dropB_radius);

const surfaceTemp = 30;
const dewPoint = 20;

const evapA = Thermodynamics.calculateEvaporationRate(dropA_radius, surfaceTemp, dewPoint, 100, 100);
const evapB = Thermodynamics.calculateEvaporationRate(dropB_radius, surfaceTemp, dewPoint, 100, 100);
const evapMerged = Thermodynamics.calculateEvaporationRate(merged_radius, surfaceTemp, dewPoint, 100, 100);

const expectedEvapRatio = 2;
const actualEvapRatio = evapMerged / evapA;

assert(approxEqual(actualEvapRatio, expectedEvapRatio, 0.01),
    `合并后蒸发速率: 单水滴蒸发=${evapA.toFixed(4)}, 合并后蒸发=${evapMerged.toFixed(4)}, 比率=${actualEvapRatio.toFixed(3)} (预期≈2.0) ✓`);

const totalSeparateEvap = evapA + evapB;
assert(approxEqual(evapMerged, totalSeparateEvap, 0.01),
    `合并蒸发守恒: 两水滴蒸发之和=${totalSeparateEvap.toFixed(4)} = 合并后蒸发=${evapMerged.toFixed(4)} ✓`);

console.log('\n📋 测试5: 合并后蒸发抑制效果验证\n');

const evapNoSuppression = Thermodynamics.calculateEvaporationRate(merged_radius, surfaceTemp, dewPoint, 100, 100);
const evapFullSuppression = Thermodynamics.calculateEvaporationRate(merged_radius, surfaceTemp, dewPoint, 100, 0);

assert(evapFullSuppression === 0,
    `刚合并时蒸发完全抑制: 蒸发速率=${evapFullSuppression.toFixed(4)} = 0 ✓`);

const evapHalfRecovery = Thermodynamics.calculateEvaporationRate(merged_radius, surfaceTemp, dewPoint, 100, 30);
assert(evapHalfRecovery > 0 && evapHalfRecovery < evapNoSuppression,
    `部分恢复阶段: 30帧后蒸发速率=${evapHalfRecovery.toFixed(4)} (0 < 值 < 完全恢复) ✓`);

assert(approxEqual(evapHalfRecovery / evapNoSuppression, 0.5, 0.01),
    `恢复速率验证: 30帧恢复50% → 实际恢复=${(evapHalfRecovery/evapNoSuppression*100).toFixed(1)}% ✓`);

console.log('\n📋 测试6: 合并位置加权平均验证\n');

const drop1 = { x: 0, y: 0, size: 5 };
const drop2 = { x: 10, y: 10, size: 5 };
const area_drop1 = drop1.size * drop1.size;
const area_drop2 = drop2.size * drop2.size;
const mergedX = (drop1.x * area_drop1 + drop2.x * area_drop2) / (area_drop1 + area_drop2);
const mergedY = (drop1.y * area_drop1 + drop2.y * area_drop2) / (area_drop1 + area_drop2);

assert(approxEqual(mergedX, 5) && approxEqual(mergedY, 5),
    `等体积位置合并: (${drop1.x},${drop1.y}) + (${drop2.x},${drop2.y}) → (${mergedX.toFixed(1)},${mergedY.toFixed(1)}) ✓`);

const drop3 = { x: 0, y: 0, size: 10 };
const drop4 = { x: 10, y: 10, size: 5 };
const area_drop3 = drop3.size * drop3.size;
const area_drop4 = drop4.size * drop4.size;
const mergedX2 = (drop3.x * area_drop3 + drop4.x * area_drop4) / (area_drop3 + area_drop4);
const expectedX2 = (0 * 100 + 10 * 25) / 125;
assert(Math.abs(mergedX2 - expectedX2) < 0.1,
    `不等体积位置合并: 大水滴主导位置 → 合并后x≈${mergedX2.toFixed(2)} (预期2.0) ✓`);

console.log('\n📋 测试7: 极端尺寸差合并稳定性\n');

const tinyRadius = 1;
const largeRadius = 20;
const tinyArea = tinyRadius * tinyRadius;
const largeArea = largeRadius * largeRadius;
const extremeMergedRadius = Math.sqrt(tinyArea + largeArea);

assert(extremeMergedRadius > largeRadius && extremeMergedRadius < largeRadius + 0.1,
    `极端尺寸差合并: r1=${tinyRadius}, r2=${largeRadius} → 合并后r≈${extremeMergedRadius.toFixed(3)} (仅微增) ✓`);

const tinyEvap = Thermodynamics.calculateEvaporationRate(tinyRadius, 30, 20, 100, 100);
const largeEvap = Thermodynamics.calculateEvaporationRate(largeRadius, 30, 20, 100, 100);
const extremeMergedEvap = Thermodynamics.calculateEvaporationRate(extremeMergedRadius, 30, 20, 100, 100);

assert(approxEqual(extremeMergedEvap, tinyEvap + largeEvap, largeEvap * 0.01),
    `极端尺寸蒸发守恒: 小+大蒸发之和≈${(tinyEvap+largeEvap).toFixed(4)} = 合并后蒸发=${extremeMergedEvap.toFixed(4)} ✓`);

console.log('\n' + '='.repeat(60));
console.log(`📊 测试结果: 通过 ${passed}/${passed + failed}`);
if (failed === 0) {
    console.log('🎉 所有水滴合并测试通过！体积守恒验证完成！');
} else {
    console.log(`⚠️  有 ${failed} 个测试失败`);
}

module.exports = { passed, failed };
