console.log('🌿 露水凝结模拟系统 - 模块化版本加载中...');

const MODULES = {
    Environment: typeof Environment !== 'undefined' ? Environment : null,
    Droplet: typeof Droplet !== 'undefined' ? Droplet : null,
    DropletManager: typeof DropletManager !== 'undefined' ? DropletManager : null,
    LeafSurface: typeof LeafSurface !== 'undefined' ? LeafSurface : null,
    Thermodynamics: typeof Thermodynamics !== 'undefined' ? Thermodynamics : null
};

function checkModules() {
    const missing = Object.entries(MODULES)
        .filter(([name, mod]) => !mod)
        .map(([name]) => name;
    
    if (missing.length > 0) {
        console.warn('⚠️  缺失模块:', missing);
        return false;
    }
    
    console.log('✅ 所有模块加载完成');
    return true;
}

function createSimulation(canvas, options = {}) {
    if (!checkModules()) {
        throw new Error('部分模块未加载，请检查脚本引用顺序');
    }
    
    return new LeafSurface(canvas, options);
}

function getModuleInfo() {
    return {
        modules: Object.keys(MODULES),
        loaded: Object.values(MODULES).filter(m => !!m).length,
        total: Object.keys(MODULES).length
    };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        createSimulation,
        checkModules,
        getModuleInfo,
        ...MODULES
    };
}

window.DewSimulation = {
    createSimulation,
    checkModules,
    getModuleInfo,
    ...MODULES
};

console.log('📦 模块系统初始化完成');
