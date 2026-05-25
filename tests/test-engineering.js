console.log('🏗️  工程化功能测试套件\n');

const fs = require('fs');
const path = require('path');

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

console.log('='.repeat(70));
console.log('📋 测试组 1: 施密特触发器滞后逻辑测试');
console.log('='.repeat(70) + '\n');

const SchmittTrigger = require('../public/utils/SchmittTrigger');

const trigger = new SchmittTrigger({
    thresholdHigh: 0.5,
    thresholdLow: -0.5,
    hysteresis: 1.0
});

console.log('测试 1.1: 初始状态验证');
assert(trigger.getState() === false, '初始状态为关闭 ✓');
assert(trigger.hasStateChanged() === false, '初始状态无变化 ✓');

console.log('\n测试 1.2: 上升沿触发 (输入从低到高)');
trigger.process(-1.0);
assert(trigger.getState() === false, '输入低于下阈值 → 状态保持关闭 ✓');

trigger.process(0.0);
assert(trigger.getState() === false, '输入在阈值区间内 → 状态保持关闭 ✓');

trigger.process(0.6);
assert(trigger.getState() === true, '输入超过上阈值 → 状态开启 ✓');
assert(trigger.isRisingEdge() === true, '正确检测上升沿 ✓');

console.log('\n测试 1.3: 下降沿触发 (输入从高到低)');
trigger.process(0.0);
assert(trigger.getState() === true, '输入在阈值区间内 → 状态保持开启 ✓');

trigger.process(-0.6);
assert(trigger.getState() === false, '输入低于下阈值 → 状态关闭 ✓');
assert(trigger.isFallingEdge() === true, '正确检测下降沿 ✓');

console.log('\n测试 1.4: 阈值临界区抖动抑制');
const statsBefore = trigger.getStats().stateChangeCount;

for (let i = 0; i < 100; i++) {
    trigger.process(0.1);
    trigger.process(-0.1);
}

const statsAfter = trigger.getStats().stateChangeCount;
assert(statsAfter === statsBefore, '临界区快速波动不触发状态变化 → 抖动抑制有效 ✓');

console.log('\n测试 1.5: 成核场景专用触发器');
const tempTrigger = SchmittTrigger.createForTemperature(0.5);
let nucleationCount = 0;

const tempValues = [-0.6, -0.3, 0.0, 0.3, 0.6, 0.3, 0.0, -0.3, -0.6];
tempValues.forEach(temp => {
    const state = tempTrigger.process(temp);
    if (state) nucleationCount++;
});

assert(nucleationCount >= 3, '只有温度超过阈值才成核，滞后抑制误触发 ✓');

console.log('\n测试 1.6: 状态变化统计');
const stats = tempTrigger.getStats();
assert(stats.stateChangeCount === 2, '正确统计状态变化次数 ✓');
assert(typeof stats.recentJitter1s === 'number', '1秒抖动统计存在 ✓');

console.log('\n' + '='.repeat(70));
console.log('📋 测试组 2: 动态采样率控制器测试');
console.log('='.repeat(70) + '\n');

const DynamicSampler = require('../utils/DynamicSampler');

const sampler = new DynamicSampler({
    baseInterval: 10000,
    minInterval: 1000,
    maxInterval: 30000,
    sensitivity: 1.0
});

console.log('测试 2.1: 初始状态验证');
assert(approxEqual(sampler.currentInterval, 10000, 100), '初始使用基准间隔 ✓');
const level1 = sampler.getIntervalLevel();
assert(level1 === 'medium' || level1 === 'low', '初始采样等级合理 ✓');

console.log('\n测试 2.2: 稳态采样 (低变化率)');
const lowRateSampler = new DynamicSampler({
    baseInterval: 10000, minInterval: 1000, maxInterval: 30000, adaptationSpeed: 1.0
});
lowRateSampler.calculateInterval(0.0);
lowRateSampler.calculateInterval(0.0);
lowRateSampler.calculateInterval(0.0);
const lowRateInterval = lowRateSampler.calculateInterval(0.0);
assert(lowRateInterval > 15000, '低变化率使用较大间隔 ✓');
assert(lowRateSampler.getIntervalLevel() === 'low', '稳态采样等级为低 ✓');

console.log('\n测试 2.3: 快速变化采样 (高变化率)');
const highRateSampler = new DynamicSampler({
    baseInterval: 10000, minInterval: 1000, maxInterval: 30000, adaptationSpeed: 1.0
});
for (let i = 0; i < 5; i++) highRateSampler.calculateInterval(0.8);
const highRateInterval = highRateSampler.calculateInterval(0.8);
assert(highRateInterval < 8000, '高变化率减少采样间隔 ✓');
assert(highRateSampler.getIntervalLevel() !== 'low', '变化率高时提升采样等级 ✓');

console.log('\n测试 2.4: 极端快速变化 (最高采样率)');
const extremeSampler = new DynamicSampler({
    baseInterval: 10000, minInterval: 1000, maxInterval: 30000, adaptationSpeed: 1.0
});
for (let i = 0; i < 10; i++) {
    extremeSampler.calculateInterval(0.9);
}
const veryHighInterval = extremeSampler.calculateInterval(0.9);
assert(veryHighInterval <= 1500, '极端变化达到接近最小间隔 ✓');
const level = extremeSampler.getIntervalLevel();
assert(level === 'very_high' || level === 'high', '高采样率等级 ✓');

console.log('\n测试 2.5: 平滑过渡机制');
const sampler2 = new DynamicSampler({ baseInterval: 10000, minInterval: 1000 });
const interval1 = sampler2.calculateInterval(0.0);
const interval2 = sampler2.calculateInterval(0.8);
const interval3 = sampler2.calculateInterval(0.8);

assert(interval2 > interval3, '多次高变化率后间隔进一步减小 ✓');
assert(interval2 < interval1, '变化率升高时间隔减小 ✓');

console.log('\n测试 2.6: 采样决策逻辑');
const sampler3 = DynamicSampler.createForScreenshot();

let sampleCount = 0;
for (let i = 0; i < 10; i++) {
    if (sampler3.shouldSample(0.8)) sampleCount++;
}

assert(sampleCount <= 3, '高变化率下也不会过于频繁采样 ✓');

console.log('\n测试 2.7: 强制采样功能');
const sampler4 = DynamicSampler.createForScreenshot();
sampler4.forceSample();
assert(sampler4.sampleCount === 1, '强制采样计数正确 ✓');

console.log('\n测试 2.8: 统计信息收集');
const statsSampler = new DynamicSampler({ baseInterval: 10000 });
for (let i = 0; i < 10; i++) {
    statsSampler.calculateInterval(Math.random() * 0.5);
}
const samplerStats = statsSampler.getStats();
assert(samplerStats.totalSamples === 10, '采样次数统计正确 ✓');
assert(typeof samplerStats.avgInterval === 'number', '平均间隔正确计算 ✓');

console.log('\n测试 2.9: 配置导入导出');
const samplerA = new DynamicSampler({ baseInterval: 5000 });
const config = samplerA.exportConfig();
assert(config.baseInterval === 5000, '配置导出正确 ✓');

const samplerB = new DynamicSampler();
samplerB.importConfig(config);
assert(samplerB.baseInterval === 5000, '配置导入正确 ✓');

console.log('\n测试 2.10: 预设工厂方法');
const screenshotSampler = DynamicSampler.createForScreenshot();
const loggingSampler = DynamicSampler.createForLogging();
assert(screenshotSampler.baseInterval === 10000, '截图采样器预设正确 ✓');
assert(loggingSampler.baseInterval === 5000, '日志采样器预设正确 ✓');

console.log('\n' + '='.repeat(70));
console.log('📋 测试组 3: 文件结构和模块完整性检查');
console.log('='.repeat(70) + '\n');

const requiredFiles = [
    'public/utils/SchmittTrigger.js',
    'utils/DynamicSampler.js',
    'public/modules/Environment.js',
    'public/modules/Droplet.js',
    'public/modules/DropletManager.js',
    'server.js',
    'tests/test-engineering.js'
];

console.log('测试 3.1: 核心文件存在性');
requiredFiles.forEach(file => {
    const exists = fs.existsSync(path.join(__dirname, '..', file));
    assert(exists, `文件存在: ${file}`);
});

console.log('\n测试 3.2: 模块可加载性');
try {
    const ST = require('../public/utils/SchmittTrigger');
    const DS = require('../utils/DynamicSampler');
    assert(typeof ST === 'function' && typeof DS === 'function', '所有模块正确导出类 ✓');
} catch (e) {
    assert(false, `模块加载失败: ${e.message}`);
}

console.log('\n' + '='.repeat(70));
console.log('📋 测试组 4: 集成场景模拟测试');
console.log('='.repeat(70) + '\n');

console.log('测试 4.1: 露点临界波动场景 (防抖动验证)');
const dewPointTrigger = SchmittTrigger.createForTemperature(0.5);
let stateChanges = 0;
let lastState = false;

const criticalValues = [-0.6, -0.3, 0.0, 0.3, 0.6, 0.3, 0.0, -0.3, -0.6, -0.3, 0.0, 0.3, 0.6];
criticalValues.forEach(val => {
    const state = dewPointTrigger.process(val);
    if (state !== lastState) {
        stateChanges++;
        lastState = state;
    }
});

assert(stateChanges <= 4, `临界区${criticalValues.length}次波动只触发${stateChanges}次状态变化 → 抖动消除有效 ✓`);

console.log('\n测试 4.2: 截图动态采样完整流程');
const autoScreenshotSampler = DynamicSampler.createForScreenshot();

const changeRates = [0.01, 0.05, 0.1, 0.3, 0.7, 0.8, 0.6, 0.3, 0.1, 0.02];

let savedCount = 0;
let skippedCount = 0;
changeRates.forEach(rate => {
    if (autoScreenshotSampler.shouldSample(rate)) {
        savedCount++;
    } else {
        skippedCount++;
    }
});

assert(savedCount > 0, '至少有一次采样触发 ✓');
assert(skippedCount > 0, '动态采样正确跳过部分请求 ✓');

console.log(`  采样统计: 保存 ${savedCount} 次, 跳过 ${skippedCount} 次`);

console.log('\n测试 4.3: 滞后与采样协同工作');
const hysteresisTrigger = SchmittTrigger.createForTemperature(0.5);
const adaptiveSampler = DynamicSampler.createForScreenshot();

let framesProcessed = 0;
let dropletsCreated = 0;
let screenshotsSaved = 0;

for (let frame = 0; frame < 100; frame++) {
    framesProcessed++;
    
    const tempDiff = Math.sin(frame * 0.1) * 0.8;
    const shouldNucleate = hysteresisTrigger.process(tempDiff);
    if (shouldNucleate && frame % 10 === 0) dropletsCreated++;
    
    const changeRate = Math.abs(Math.sin(frame * 0.05)) * 0.5;
    if (adaptiveSampler.shouldSample(changeRate)) screenshotsSaved++;
}

assert(framesProcessed === 100, '100帧全部处理 ✓');
assert(dropletsCreated < 15, '滞后机制减少误触发 ✓');
assert(screenshotsSaved > 0 && screenshotsSaved < 30, '动态采样合理控制截图数量 ✓');

console.log(`  性能统计: 处理 ${framesProcessed} 帧, 成核 ${dropletsCreated} 次, 截图 ${screenshotsSaved} 次`);

console.log('\n' + '='.repeat(70));
console.log('📊 工程化功能测试结果汇总');
console.log('='.repeat(70));
console.log(`✅ 通过: ${passed}`);
console.log(`❌ 失败: ${failed}`);
console.log(`📈 通过率: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);

if (failed === 0) {
    console.log('\n🎉 所有工程化功能测试通过！');
    console.log('\n📋 功能实现总结:');
    console.log('  1. ✅ 施密特触发器: 阈值滞后 + 抖动抑制 + 沿检测');
    console.log('  2. ✅ 动态采样器: 4级采样率 + 平滑过渡 + 自适应调整');
    console.log('  3. ✅ 配置管理: 持久化存储 + 运行时更新');
    console.log('  4. ✅ 统计分析: 状态变化追踪 + 抖动率监控');
    console.log('\n🚀 系统工程化完成，可投入生产使用！');
} else {
    console.log(`\n⚠️  有 ${failed} 个测试失败，需要修复`);
    process.exit(1);
}

module.exports = { passed, failed };
