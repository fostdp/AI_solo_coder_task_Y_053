# 🌿 露水凝结模拟系统 - 模块化架构文档

## 📐 架构设计原则

### 核心设计目标
1. **关注点分离** - 将物理计算与渲染逻辑分离
2. **松耦合** - 模块间通过接口通信，无硬依赖
3. **可测试** - 每个模块可独立测试
4. **可扩展** - 便于添加新的物理模型或渲染方式

---

## 📦 模块架构

```
┌─────────────────────────────────────────────────────────────────┐
│                        LeafSurfaceV2                              │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    Environment (环境模块)                   │  │
│  │  - 温湿度管理  - 热力学计算  - 定时更新  - 事件通知        │  │
│  └───────────────────────────────────┬───────────────────────┘  │
│                                      │                           │
│  ┌───────────────────────────────────▼───────────────────────┐  │
│  │                DropletManager (液滴管理器)                   │  │
│  │  - 成核检测  - 液滴生命周期  - 合并逻辑  - 统计汇总        │  │
│  └───────────────────────────────────┬───────────────────────┘  │
│                                      │                           │
│  ┌───────────────────────────────────▼───────────────────────┐  │
│  │                  Droplet (液滴实体)                          │  │
│  │  - 位置速度  - 大小状态  - 生长蒸发  - 碰撞检测            │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔧 模块详情

### 1. 🌡️ Environment (环境模块)
**文件**: `public/modules/Environment.js`

**职责**: 
- 管理环境参数（温度、湿度、表面温度）
- 计算热力学派生值（露点、饱和蒸气压、表面张力）
- 定时更新环境状态
- 状态变更事件通知

**核心API**:
```javascript
// 创建环境实例
const env = new Environment({
    airTemperature: 25,      // 环境温度
    relativeHumidity: 60,    // 相对湿度
    surfaceTemperature: 20,   // 表面温度
    updateInterval: 100       // 更新间隔(ms)
});

// 参数设置
env.setAirTemperature(30);
env.setRelativeHumidity(80);
env.setSurfaceTemperature(15);
env.setParameters({ ... });

// 获取状态
const state = env.getState();
// 返回: { airTemperature, relativeHumidity, surfaceTemperature, 
//         dewPoint, saturationVaporPressure, surfaceTension, ... }

// 事件监听
env.addListener((environment) => { /* 状态变更回调 */ });
env.removeListener(callback);

// 自动更新控制
env.startAutoUpdate();
env.stopAutoUpdate();

// 辅助计算
const prob = env.getNucleationProbability(50);  // 成核概率
```

---

### 2. 💧 Droplet (液滴模块)
**文件**: `public/modules/Droplet.js`

**职责**:
- 单个液滴的物理状态管理
- 生长/蒸发物理计算
- 碰撞/合并检测
- 状态历史记录

**核心API**:
```javascript
// 创建液滴
const droplet = new Droplet(x, y, initialSize, {
    contactAngle: 80,
    surfaceEnergy: 0.072,
    velocityX: 0,
    velocityY: 0
});

// 工厂方法 - 成核创建
const nucleated = Droplet.createNucleated(x, y, energy = 0.5);

// 更新状态（每帧调用）
droplet.update(environment, deltaTime = 1);

// 合并操作
droplet.mergeWith(otherDroplet);

// 碰撞检测
const touching = droplet.isTouching(otherDroplet);
const distance = droplet.distanceTo(otherDroplet);

// 状态获取
const state = droplet.getState();  // { id, x, y, size, age, state, ... }
const area = droplet.getSurfaceArea();
const volume = droplet.getVolume();
const avgGrowth = droplet.getAverageGrowthRate();

// 渲染
droplet.draw(ctx);

// 状态值
// - 'active': 活跃状态
// - 'merged': 已被合并
// - 'evaporated': 已蒸发消失
// - 'fallen': 已滚落表面
```

---

### 3. 📦 DropletManager (液滴管理器)
**文件**: `public/modules/DropletManager.js`

**职责**:
- 管理所有液滴实例的生命周期
- 成核位点管理与检测
- 液滴合并协调
- 统计数据汇总
- 成核阈值滞后处理

**核心API**:
```javascript
// 创建管理器
const manager = new DropletManager(canvas, {
    maxDroplets: 500,               // 最大液滴数
    nucleationSiteCount: 200,       // 成核位点数
    hysteresisMargin: 0.5,          // 滞后阈值
    nucleationRateParam: 50,        // 成核率参数
    growthRateParam: 50,            // 生长率参数
    evaporationRateParam: 50        // 蒸发率参数
});

// 更新（每帧调用）
manager.update(environment, deltaTime = 1);

// 手动成核
manager.nucleate(environment);

// 渲染所有液滴
manager.draw();

// 参数设置
manager.setSimulationParameters({
    nucleationRate: 75,
    growthRate: 60,
    evaporationRate: 55
});

// 统计信息
const stats = manager.getStats();
// 返回: { count, avgSize, totalSize, totalVolume, totalArea, 
//         totalNucleated, totalMerged, totalEvaporated, totalFallen }

// 查询操作
const droplets = manager.getDropletStates();
const nearby = manager.findNearbyDroplets(x, y, radius);

// 状态导出
const state = manager.exportState();

// 重置
manager.reset();
```

---

### 4. 🍃 LeafSurfaceV2 (叶片表面)
**文件**: `public/LeafSurfaceV2.js`

**职责**:
- 协调环境模块与液滴管理器
- 叶片背景纹理生成
- 叶脉渲染
- 成核位点可视化
- 对外提供统一的控制接口

**核心API**:
```javascript
// 创建模拟实例
const leaf = new LeafSurfaceV2(canvas, {
    airTemperature: 25,
    relativeHumidity: 60,
    surfaceTemperature: 20,
    maxDroplets: 500,
    nucleationSiteCount: 200,
    hysteresisMargin: 0.5
});

// 生命周期控制
leaf.start();      // 启动模拟和环境自动更新
leaf.stop();       // 暂停模拟
leaf.reset();      // 重置所有状态

// 每帧更新
leaf.update(deltaTime);

// 渲染
leaf.draw();

// 参数设置
leaf.setEnvironmentParameters({ ... });
leaf.setSimulationParameters({ ... });

// 状态获取
const envState = leaf.getEnvironmentState();
const simStats = leaf.getSimulationStats();
const fullState = leaf.getFullState();

// 事件监听
leaf.addEnvironmentListener((env) => { /* 环境变更回调 */ });

// 数据导出
const snapshot = leaf.exportSnapshot();
```

---

### 5. ⚛️ Thermodynamics (热力学计算)
**文件**: `public/thermodynamics.js`

**职责**:
- 纯函数式热力学计算
- 露点温度计算（Magnus-Tetens公式）
- 饱和蒸气压计算
- 表面张力计算
- 成核概率计算
- 生长/蒸发速率计算

**核心API**:
```javascript
// 饱和蒸气压 (hPa)
const svp = Thermodynamics.calculateSaturationVaporPressure(temperature);

// 露点温度 (°C)
const dp = Thermodynamics.calculateDewPoint(temperature, relativeHumidity);

// 临界露点温度
const cdp = Thermodynamics.calculateCriticalDewPoint(surfaceTemp, contactAngle);

// 表面张力 (mN/m)
const gamma = Thermodynamics.calculateSurfaceTension(temperature);

// 成核概率 (0-1)
const np = Thermodynamics.calculateNucleationProbability(surfaceTemp, dewPoint, rate);

// 生长速率
const gr = Thermodynamics.calculateGrowthRate(dropletSize, surfaceTemp, dewPoint, rate);

// 蒸发速率
const er = Thermodynamics.calculateEvaporationRate(size, surfaceTemp, dewPoint, rate, framesSinceMerge);
```

---

## 🔄 模块间通信

### 观察者模式 (事件驱动)
```
Environment 发生变更
    ↓ 通知
所有注册的 Listener (DropletManager, LeafSurface, UI)
    ↓ 响应
各自更新内部状态 / 刷新界面
```

### 数据流方向
```
用户输入 → UI → LeafSurface → Environment
                                        ↓
                                   热力学计算
                                        ↓
DropletManager ← Environment ← 派生状态
       ↓
   Droplet (批量)
       ↓
   渲染输出
```

---

## 🧪 测试策略

### 单元测试
- **Environment**: 参数设置、边界条件、事件通知
- **Droplet**: 物理计算、状态转换、合并逻辑
- **Thermodynamics**: 公式验证、数值范围
- **DropletManager**: 生命周期管理、统计汇总

### 集成测试
- 模块间通信
- 完整生命周期流程
- 边界条件下的协作

### 性能测试
- 大量液滴下的帧率
- 内存占用情况
- 更新逻辑效率

---

## 📊 架构优势

### ✅ 优点
1. **可维护性强**: 每个模块职责单一，代码定位清晰
2. **易于测试**: 模块可独立实例化和测试
3. **扩展灵活**: 便于替换/升级某个模块（如物理模型）
4. **复用性高**: 模块可在其他项目中复用
5. **并行开发**: 多个开发者可同时开发不同模块

### ⚠️ 注意事项
1. 避免模块间循环依赖
2. 保持接口稳定性（减少破坏性变更）
3. 合理的错误处理和边界检查
4. 充分的文档和类型注释

---

## 🚀 扩展方向

### 近期规划
- [ ] 添加空间温度梯度支持
- [ ] 支持不同表面材质参数
- [ ] 添加液滴滚落物理模拟
- [ ] 实现快照保存/恢复功能

### 长期规划
- [ ] WebGL 加速渲染
- [ ] 3D 表面支持
- [ ] 多叶片场景
- [ ] 风场/气流模拟

---

## 📝 使用说明

### 基础用法
```javascript
// 1. 引入所有模块脚本（按依赖顺序）
// thermodynamics.js → Environment.js → Droplet.js → DropletManager.js → LeafSurfaceV2.js

// 2. 创建模拟
const canvas = document.getElementById('simulationCanvas');
const simulation = new LeafSurfaceV2(canvas);

// 3. 启动
simulation.start();

// 4. 渲染循环
function animate() {
    if (simulation.isRunning) {
        simulation.update(1);
    }
    simulation.draw();
    requestAnimationFrame(animate);
}
animate();
```

### 模块化工厂函数（推荐）
```javascript
// 使用 modules/index.js 提供的工厂
const simulation = DewSimulation.createSimulation(canvas, {
    airTemperature: 22,
    relativeHumidity: 75,
    surfaceTemperature: 18
});

// 获取模块信息
console.log(DewSimulation.getModuleInfo());
```

---

**文档版本**: 2.0  
**最后更新**: 2026-05-16  
**维护者**: 露水凝结模拟开发团队
