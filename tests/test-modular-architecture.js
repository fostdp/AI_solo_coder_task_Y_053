console.log('🏗️  模块化架构测试套件\n');

const path = require('path');
const fs = require('fs');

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

const MODULES_DIR = path.join(__dirname, '..', 'public', 'modules');
const moduleFiles = [
    'Environment.js',
    'Droplet.js', 
    'DropletManager.js',
    'index.js'
];

console.log('📋 测试1: 模块文件存在性检查\n');

moduleFiles.forEach(file => {
    const filePath = path.join(MODULES_DIR, file);
    const exists = fs.existsSync(filePath);
    assert(exists, `模块文件存在: ${file}`);
});

const mainFiles = [
    'LeafSurfaceV2.js',
    'app-modular.js',
    'index-modular.html'
].map(f => path.join(__dirname, '..', 'public', f));

mainFiles.forEach(filePath => {
    const exists = fs.existsSync(filePath);
    assert(exists, `主文件存在: ${path.basename(filePath)}`);
});

console.log('\n📋 测试2: 模块依赖性与解耦检查\n');

const dropletManagerCode = fs.readFileSync(path.join(MODULES_DIR, 'DropletManager.js'), 'utf8');
const envCode = fs.readFileSync(path.join(MODULES_DIR, 'Environment.js'), 'utf8');
const dropletCode = fs.readFileSync(path.join(MODULES_DIR, 'Droplet.js'), 'utf8');

const envHasNoDropletRef = !envCode.includes('Droplet') && !envCode.includes('droplet');
assert(envHasNoDropletRef, 'Environment模块无液滴硬依赖 → 解耦良好');

const dropletHasNoManagerRef = !dropletCode.includes('DropletManager') && !dropletCode.includes('Manager');
assert(dropletHasNoManagerRef, 'Droplet模块无管理器硬依赖 → 解耦良好');

const dropletManagerUsesEnv = dropletManagerCode.includes('Environment');
assert(dropletManagerUsesEnv, 'DropletManager依赖Environment模块 → 架构正确');

console.log('\n📋 测试3: 环境模块功能完整性\n');

const Thermodynamics = require('../public/thermodynamics.js');
eval(fs.readFileSync(path.join(MODULES_DIR, 'Environment.js'), 'utf8'));

const testEnv = new Environment({
    airTemperature: 25,
    relativeHumidity: 60,
    surfaceTemperature: 20
});

const state = testEnv.getState();
assert(state.airTemperature === 25, '环境温度正确设置');
assert(state.relativeHumidity === 60, '相对湿度正确设置');
assert(state.surfaceTemperature === 20, '表面温度正确设置');
assert(typeof state.dewPoint === 'number' && !isNaN(state.dewPoint), '露点温度正常计算');
assert(typeof state.saturationVaporPressure === 'number', '饱和蒸气压正常计算');
assert(typeof state.surfaceTension === 'number', '表面张力正常计算');

testEnv.setAirTemperature(30);
assert(testEnv.getState().airTemperature === 30, '环境温度更新正确');

testEnv.setRelativeHumidity(80);
assert(testEnv.getState().relativeHumidity === 80, '相对湿度更新正确');

testEnv.setSurfaceTemperature(15);
assert(testEnv.getState().surfaceTemperature === 15, '表面温度更新正确');

const nucleationProb = testEnv.getNucleationProbability(50);
assert(typeof nucleationProb === 'number' && nucleationProb >= 0 && nucleationProb <= 1, '成核概率计算正确');

console.log('\n📋 测试4: 液滴模块功能完整性\n');

eval(fs.readFileSync(path.join(MODULES_DIR, 'Droplet.js'), 'utf8'));

const testDroplet = new Droplet(400, 300, 5);

assert(testDroplet.x === 400 && testDroplet.y === 300, '液滴位置正确初始化');
assert(testDroplet.size === 5, '液滴大小正确初始化');
assert(typeof testDroplet.state === 'string', '液滴状态属性存在');
assert(typeof testDroplet.age === 'number', '液滴年龄属性存在');

const dropletState = testDroplet.getState();
assert(typeof dropletState === 'object', '液滴状态获取正确');
assert(dropletState.id.length > 0, '液滴ID唯一标识存在');

const surfaceArea = testDroplet.getSurfaceArea();
const volume = testDroplet.getVolume();
assert(surfaceArea > 0 && !isNaN(surfaceArea), '表面积计算正确');
assert(volume > 0 && !isNaN(volume), '体积计算正确');

const droplet2 = new Droplet(402, 300, 5);
const isTouching = testDroplet.isTouching(droplet2);
assert(isTouching === true, '液滴碰撞检测正确');

console.log('\n📋 测试5: 液滴管理器功能完整性\n');

eval(fs.readFileSync(path.join(MODULES_DIR, 'DropletManager.js'), 'utf8'));

const mockCanvas = {
    width: 800,
    height: 600,
    getContext: () => ({})
};

const manager = new DropletManager(mockCanvas);

assert(Array.isArray(manager.droplets), '液滴数组存在');
assert(typeof manager.nucleationSites === 'object', '成核位点存在');
assert(typeof manager.frameCount === 'number', '帧计数存在');

const stats = manager.getStats();
assert(typeof stats.count === 'number', '统计-数量字段存在');
assert(typeof stats.avgSize === 'number', '统计-平均大小字段存在');
assert(typeof stats.totalNucleated === 'number', '统计-总成核数字段存在');

manager.setSimulationParameters({
    nucleationRate: 75,
    growthRate: 60,
    evaporationRate: 55
});
assert(manager.nucleationRateParam === 75, '成核率参数设置正确');
assert(manager.growthRateParam === 60, '生长率参数设置正确');
assert(manager.evaporationRateParam === 55, '蒸发率参数设置正确');

console.log('\n📋 测试6: 模块间通信机制\n');

let listenerCalled = false;
let listenerData = null;

testEnv.addListener((env) => {
    listenerCalled = true;
    listenerData = env;
});

testEnv.setAirTemperature(35);

assert(listenerCalled === true, '事件监听器正确触发');
assert(listenerData !== null, '事件传递数据正确');
assert(listenerData.getState().airTemperature === 35, '事件传递的环境状态正确');

console.log('\n📋 测试7: 状态管理与数据导出\n');

const exportState = manager.exportState();
assert(typeof exportState.frameCount === 'number', '导出-帧计数存在');
assert(typeof exportState.stats === 'object', '导出-统计对象存在');
assert(Array.isArray(exportState.droplets), '导出-液滴数组存在');
assert(Array.isArray(exportState.nucleationSites), '导出-成核位点存在');

console.log('\n📋 测试8: 自动更新机制\n');

assert(typeof testEnv.startAutoUpdate === 'function', '自动更新启动方法存在');
assert(typeof testEnv.stopAutoUpdate === 'function', '自动更新停止方法存在');

const initialUpdateTime = testEnv.lastUpdateTime;
assert(typeof initialUpdateTime === 'number', '更新时间戳存在');

console.log('\n📋 测试9: 模块化工厂函数\n');

eval(fs.readFileSync(path.join(MODULES_DIR, 'index.js'), 'utf8'));

const moduleInfo = getModuleInfo();
assert(typeof moduleInfo === 'object', '模块信息获取正确');
assert(Array.isArray(moduleInfo.modules), '模块列表存在');
assert(moduleInfo.loaded > 0, '已加载模块计数正确');

console.log('\n📋 测试10: 边界条件处理\n');

const extremeEnv = new Environment({
    airTemperature: -10,
    relativeHumidity: 100,
    surfaceTemperature: -15
});
const extremeState = extremeEnv.getState();
assert(extremeState.airTemperature === -10, '低温边界处理正确');
assert(extremeState.relativeHumidity === 100, '高湿度边界处理正确');

extremeEnv.setRelativeHumidity(150);
assert(extremeEnv.getState().relativeHumidity === 100, '湿度边界限制正确（不超过100%）');

extremeEnv.setRelativeHumidity(-50);
assert(extremeEnv.getState().relativeHumidity === 0, '湿度边界限制正确（不低于0%）');

console.log('\n' + '='.repeat(60));
console.log(`📊 架构测试结果: 通过 ${passed}/${passed + failed}`);

if (failed === 0) {
    console.log('🎉 所有模块化架构测试通过！');
    console.log('\n📐 架构特性总结:');
    console.log('  1. ✅ 关注点分离: 环境、液滴、管理器各自独立');
    console.log('  2. ✅ 松耦合: 模块间通过接口通信，无硬依赖');
    console.log('  3. ✅ 事件驱动: 使用观察者模式实现状态变更通知');
    console.log('  4. ✅ 可扩展: 工厂函数便于创建和测试');
    console.log('  5. ✅ 边界保护: 参数验证确保鲁棒性');
    console.log('  6. ✅ 状态可导出: 便于调试和数据持久化');
} else {
    console.log(`⚠️  有 ${failed} 个测试失败，需要修复`);
    process.exit(1);
}
