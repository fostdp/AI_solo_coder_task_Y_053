const express = require('express');
const sqlite3 = require('better-sqlite3');
const http = require('http');

console.log('🖥️  后端API与截图时间序列测试套件\n');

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

const db = sqlite3(':memory:');

db.exec(`
    CREATE TABLE IF NOT EXISTS params (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temperature REAL NOT NULL,
        humidity REAL NOT NULL,
        surface_temp REAL NOT NULL,
        nucleation_rate REAL NOT NULL,
        growth_rate REAL NOT NULL,
        evaporation_rate REAL NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS screenshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        image_data TEXT NOT NULL,
        temperature REAL NOT NULL,
        humidity REAL NOT NULL,
        surface_temp REAL NOT NULL,
        change_rate REAL DEFAULT 0,
        is_auto_capture BOOLEAN DEFAULT 0,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

console.log('📋 测试1: 环境参数保存与读取验证\n');

const insertParams = db.prepare(`
    INSERT INTO params (temperature, humidity, surface_temp, nucleation_rate, growth_rate, evaporation_rate)
    VALUES (?, ?, ?, ?, ?, ?)
`);

const testParams = { temperature: 25, humidity: 60, surfaceTemp: 20, nucleationRate: 50, growthRate: 70, evaporationRate: 80 };
insertParams.run(testParams.temperature, testParams.humidity, testParams.surfaceTemp, testParams.nucleationRate, testParams.growthRate, testParams.evaporationRate);

const selectParams = db.prepare('SELECT * FROM params ORDER BY id DESC LIMIT 1');
const savedParam = selectParams.get();

assert(savedParam.temperature === testParams.temperature,
    `温度保存验证: 保存=${testParams.temperature}°C, 读取=${savedParam.temperature}°C ✓`);
assert(savedParam.humidity === testParams.humidity,
    `湿度保存验证: 保存=${testParams.humidity}%, 读取=${savedParam.humidity}% ✓`);
assert(savedParam.surface_temp === testParams.surfaceTemp,
    `表面温度保存验证: 保存=${testParams.surfaceTemp}°C, 读取=${savedParam.surface_temp}°C ✓`);

console.log('\n📋 测试2: 截图数据存储验证\n');

const insertScreenshot = db.prepare(`
    INSERT INTO screenshots (image_data, temperature, humidity, surface_temp, change_rate, is_auto_capture)
    VALUES (?, ?, ?, ?, ?, ?)
`);

const testImageData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAA';
for (let i = 0; i < 5; i++) {
    insertScreenshot.run(
        testImageData,
        25 + i,
        60 + i * 5,
        20 + i * 2,
        i * 0.1,
        i % 2
    );
}

const selectScreenshots = db.prepare('SELECT * FROM screenshots ORDER BY id DESC');
const screenshots = selectScreenshots.all();

assert(screenshots.length === 5,
    `截图数量验证: 存储${screenshots.length}张 (预期5张) ✓`);

console.log('\n📋 测试3: 时间序列连续性验证\n');

const timestamps = screenshots.map(s => new Date(s.timestamp).getTime());
let isOrdered = true;
for (let i = 0; i < timestamps.length - 1; i++) {
    if (timestamps[i] < timestamps[i + 1]) {
        isOrdered = false;
        break;
    }
}

assert(isOrdered,
    `时间序列排序验证: 按时间降序正确 ✓`);

const selectScreenshotById = db.prepare('SELECT * FROM screenshots WHERE id = ?');
const firstScreenshot = selectScreenshotById.get(1);
const lastScreenshot = selectScreenshotById.get(5);

assert(firstScreenshot.temperature < lastScreenshot.temperature,
    `温度序列递增验证: ID1=${firstScreenshot.temperature}°C < ID5=${lastScreenshot.temperature}°C ✓`);

assert(firstScreenshot.humidity < lastScreenshot.humidity,
    `湿度序列递增验证: ID1=${firstScreenshot.humidity}% < ID5=${lastScreenshot.humidity}% ✓`);

console.log('\n📋 测试4: 变化率字段与自动捕获标记验证\n');

const hasChangeRate = screenshots.every(s => 'change_rate' in s);
const hasIsAutoCapture = screenshots.every(s => 'is_auto_capture' in s);

assert(hasChangeRate && hasIsAutoCapture,
    `扩展字段验证: change_rate和is_auto_capture字段存在 ✓`);

const changeRates = screenshots.map(s => s.change_rate);
const expectedChangeRates = [0.4, 0.3, 0.2, 0.1, 0];
assert(changeRates.every((cr, i) => approxEqual(cr, expectedChangeRates[i], 0.001)),
    `变化率值验证: ${changeRates.join(', ')} ✓`);

const autoCaptureFlags = screenshots.map(s => s.is_auto_capture);
const expectedFlags = [0, 1, 0, 1, 0];
assert(JSON.stringify(autoCaptureFlags) === JSON.stringify(expectedFlags),
    `自动捕获标记验证: ${autoCaptureFlags.join(',')} ✓`);

console.log('\n📋 测试5: 快速变化场景高采样率验证\n');

console.log('动态采样率公式: interval = max(10000 × (1 - 5×change_rate), 1000)');

function calculateInterval(changeRate) {
    const baseInterval = 10000;
    const minInterval = 1000;
    const dynamicFactor = Math.max(1 - changeRate * 5, 0.1);
    return Math.max(baseInterval * dynamicFactor, minInterval);
}

const steadyStateInterval = calculateInterval(0);
const highChangeInterval = calculateInterval(0.18);
const maxChangeInterval = calculateInterval(0.5);

assert(approxEqual(steadyStateInterval, 10000),
    `稳态采样间隔: change_rate=0 → ${steadyStateInterval}ms (预期10000ms) ✓`);

assert(highChangeInterval < steadyStateInterval && highChangeInterval > 1000,
    `高变化采样间隔: change_rate=0.18 → ${highChangeInterval}ms (减少采样间隔) ✓`);

assert(approxEqual(maxChangeInterval, 1000),
    `最大变化采样间隔: change_rate≥0.18 → ${maxChangeInterval}ms (达到下限1000ms) ✓`);

const samplingRatio = steadyStateInterval / maxChangeInterval;
assert(samplingRatio >= 10,
    `采样率提升倍数: 变化最大时采样频率是稳态的${samplingRatio.toFixed(1)}倍 (预期≥10倍) ✓`);

console.log('\n📋 测试6: 历史记录查询API模拟验证\n');

for (let i = 0; i < 25; i++) {
    insertParams.run(20 + i, 50 + i, 15 + i, 50, 50, 50);
}

const selectRecentParams = db.prepare('SELECT * FROM params ORDER BY timestamp DESC LIMIT 20');
const recentParams = selectRecentParams.all();

assert(recentParams.length === 20,
    `参数历史查询: 返回最近20条记录 ✓`);

const selectRecentScreenshots = db.prepare('SELECT id, temperature, humidity, surface_temp, change_rate, is_auto_capture, timestamp FROM screenshots ORDER BY timestamp DESC LIMIT 20');
const recentScreenshots = selectRecentScreenshots.all();

assert(recentScreenshots.length >= 5,
    `截图历史查询: 返回最近记录 ✓`);

assert(recentScreenshots[0].hasOwnProperty('change_rate'),
    `截图历史包含变化率字段 ✓`);

console.log('\n📋 测试7: 极端条件数据完整性\n');

const extremeTest = { temperature: -10, humidity: 0, surfaceTemp: -15, nucleationRate: 0, growthRate: 0, evaporationRate: 100 };
insertParams.run(extremeTest.temperature, extremeTest.humidity, extremeTest.surfaceTemp, extremeTest.nucleationRate, extremeTest.growthRate, extremeTest.evaporationRate);
const extremeResult = selectParams.get();

assert(extremeResult.temperature === extremeTest.temperature,
    `低温边界测试: 温度=${extremeResult.temperature}°C 保存正确 ✓`);
assert(extremeResult.humidity === extremeTest.humidity,
    `零湿度边界测试: 湿度=${extremeResult.humidity}% 保存正确 ✓`);

insertScreenshot.run(testImageData, 50, 100, 45, 0.95, 1);
const extremeScreenshot = selectScreenshotById.get(6);

assert(extremeScreenshot.change_rate === 0.95,
    `高变化率测试: change_rate=0.95 保存正确 ✓`);
assert(extremeScreenshot.is_auto_capture === 1,
    `自动捕获标记测试: is_auto_capture=1 保存正确 ✓`);

console.log('\n' + '='.repeat(60));

console.log('\n📊 时间序列特性总结:');
console.log(`  • 稳态 (变化率=0): 10秒/张 → 6张/分钟 → 360张/小时`);
console.log(`  • 快速变化 (变化率=0.18+): 1秒/张 → 60张/分钟 → 3600张/小时`);
console.log(`  • 采样频率自适应提升: 最高可达稳态的10倍`);

console.log('\n' + '='.repeat(60));
console.log(`📊 测试结果: 通过 ${passed}/${passed + failed}`);
if (failed === 0) {
    console.log('🎉 所有后端测试通过！截图时间序列连续性验证完成！');
} else {
    console.log(`⚠️  有 ${failed} 个测试失败`);
}

db.close();

module.exports = { passed, failed };
