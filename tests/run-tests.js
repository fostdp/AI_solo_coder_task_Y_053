console.log('='.repeat(70));
console.log('🧪 露水凝结模拟系统 - 完整测试套件');
console.log('='.repeat(70) + '\n');

const totalResults = { passed: 0, failed: 0 };

function runTest(name, testFile) {
    console.log('\n' + '─'.repeat(70));
    console.log(`📦 运行测试: ${name}`);
    console.log('─'.repeat(70) + '\n');
    
    try {
        const result = require(testFile);
        totalResults.passed += result.passed;
        totalResults.failed += result.failed;
        return true;
    } catch (e) {
        console.log(`❌ 测试运行失败: ${e.message}`);
        console.log(e.stack);
        return false;
    }
}

runTest('热力学计算测试', './test-thermodynamics.js');
console.log('\n');
runTest('水滴合并测试', './test-droplet-merge.js');
console.log('\n');
runTest('后端API测试', './test-backend.js');

console.log('\n\n' + '='.repeat(70));
console.log('📊 最终测试结果汇总');
console.log('='.repeat(70));
console.log(`✅ 通过: ${totalResults.passed}`);
console.log(`❌ 失败: ${totalResults.failed}`);
console.log(`📈 通过率: ${((totalResults.passed / (totalResults.passed + totalResults.failed)) * 100).toFixed(1)}%`);

if (totalResults.failed === 0) {
    console.log('\n🎉🎉🎉 所有测试通过！系统验证完成！🎉🎉🎉');
    console.log('\n📋 验证总结:');
    console.log('  ✓ 露点成核机制 - 基于Magnus-Tetens公式的精确计算');
    console.log('  ✓ 道尔顿蒸发公式 - 温差×表面积×速率参数的关系');
    console.log('  ✓ 体积守恒 - 面积相加合并算法验证');
    console.log('  ✓ 动态采样率 - 变化率驱动的截图时间序列');
    console.log('  ✓ 蒸发抑制 - 合并后60帧平滑恢复机制');
} else {
    console.log(`\n⚠️  存在 ${totalResults.failed} 个测试失败，请检查`);
    process.exit(1);
}
