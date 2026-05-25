const express = require('express');
const sqlite3 = require('better-sqlite3');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');

const DynamicSampler = require('./utils/DynamicSampler');

const app = express();
const PORT = 3000;

const screenshotSampler = DynamicSampler.createForScreenshot();
const configSampler = DynamicSampler.createForLogging();

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static('public'));

const db = sqlite3('simulation.db');

db.exec(`
    CREATE TABLE IF NOT EXISTS params (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temperature REAL NOT NULL,
        humidity REAL NOT NULL,
        surface_temp REAL NOT NULL,
        nucleation_rate REAL NOT NULL,
        growth_rate REAL NOT NULL,
        evaporation_rate REAL NOT NULL,
        change_rate REAL DEFAULT 0,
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
        sample_interval REAL DEFAULT 10000,
        interval_level TEXT DEFAULT 'medium',
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS config (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT NOT NULL,
        type TEXT DEFAULT 'string',
        description TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

const existingColumns = db.prepare("PRAGMA table_info(screenshots)").all();
const hasChangeRate = existingColumns.some(c => c.name === 'change_rate');
const hasIsAutoCapture = existingColumns.some(c => c.name === 'is_auto_capture');

if (!hasChangeRate) {
    db.exec("ALTER TABLE screenshots ADD COLUMN change_rate REAL DEFAULT 0");
}
if (!hasIsAutoCapture) {
    db.exec("ALTER TABLE screenshots ADD COLUMN is_auto_capture BOOLEAN DEFAULT 0");
}

app.post('/api/params', (req, res) => {
    try {
        const { temperature, humidity, surfaceTemp, nucleationRate, growthRate, evaporationRate } = req.body;
        
        const stmt = db.prepare(`
            INSERT INTO params (temperature, humidity, surface_temp, nucleation_rate, growth_rate, evaporation_rate)
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        
        stmt.run(temperature, humidity, surfaceTemp, nucleationRate, growthRate, evaporationRate);
        
        res.json({ success: true, message: '参数保存成功' });
    } catch (error) {
        console.error('保存参数失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/screenshot', (req, res) => {
    try {
        const { image, params, changeRate = 0, autoCapture = false, force = false } = req.body;
        const { temperature, humidity, surfaceTemp } = params;
        
        let shouldSave = true;
        let samplingReason = 'manual';
        
        if (autoCapture && !force) {
            shouldSave = screenshotSampler.shouldSample(changeRate);
            samplingReason = screenshotSampler.getIntervalLevel();
        }
        
        if (!shouldSave) {
            return res.json({ 
                success: true, 
                skipped: true,
                reason: 'sampling_rate_control',
                currentInterval: screenshotSampler.currentInterval,
                intervalLevel: screenshotSampler.getIntervalLevel(),
                changeRate: changeRate
            });
        }
        
        const samplerStats = screenshotSampler.getStats();
        
        const stmt = db.prepare(`
            INSERT INTO screenshots (image_data, temperature, humidity, surface_temp, change_rate, is_auto_capture, sample_interval, interval_level)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        
        stmt.run(image, temperature, humidity, surfaceTemp, changeRate, autoCapture ? 1 : 0, samplerStats.currentInterval, samplerStats.intervalLevel);
        
        res.json({ 
            success: true, 
            message: '截图保存成功', 
            changeRate,
            samplingReason,
            currentInterval: samplerStats.currentInterval,
            intervalLevel: samplerStats.intervalLevel
        });
    } catch (error) {
        console.error('保存截图失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/history', (req, res) => {
    try {
        const params = db.prepare('SELECT * FROM params ORDER BY timestamp DESC LIMIT 20').all();
        const screenshots = db.prepare('SELECT id, temperature, humidity, surface_temp, change_rate, is_auto_capture, timestamp FROM screenshots ORDER BY timestamp DESC LIMIT 20').all();
        
        res.json({ success: true, params, screenshots });
    } catch (error) {
        console.error('获取历史记录失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/sampler/stats', (req, res) => {
    try {
        const screenshotStats = screenshotSampler.getStats();
        const configStats = configSampler.getStats();
        
        res.json({
            success: true,
            screenshotSampler: screenshotStats,
            configSampler: configStats
        });
    } catch (error) {
        console.error('获取采样器状态失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/sampler/config', (req, res) => {
    try {
        const { screenshotConfig, loggingConfig } = req.body;
        
        if (screenshotConfig) {
            screenshotSampler.importConfig(screenshotConfig);
        }
        if (loggingConfig) {
            configSampler.importConfig(loggingConfig);
        }
        
        res.json({
            success: true,
            message: '采样器配置已更新',
            screenshotConfig: screenshotSampler.exportConfig(),
            loggingConfig: configSampler.exportConfig()
        });
    } catch (error) {
        console.error('更新采样器配置失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

const defaultConfig = {
    'hysteresis_enabled': 'true',
    'hysteresis_margin': '0.5',
    'screenshot_auto_enabled': 'true',
    'screenshot_base_interval': '10000',
    'screenshot_min_interval': '1000',
    'screenshot_sensitivity': '1.2',
    'droplet_merge_enabled': 'true',
    'evaporation_enabled': 'true',
    'ui_theme': 'default'
};

Object.entries(defaultConfig).forEach(([key, value]) => {
    try {
        const stmt = db.prepare('INSERT OR IGNORE INTO config (key, value) VALUES (?, ?)');
        stmt.run(key, value);
    } catch (e) {}
});

app.get('/api/config', (req, res) => {
    try {
        const configs = db.prepare('SELECT key, value, type, description FROM config').all();
        const configObj = {};
        configs.forEach(c => {
            let value = c.value;
            if (c.type === 'number') value = parseFloat(value);
            else if (c.type === 'boolean') value = value === 'true';
            configObj[c.key] = value;
        });
        
        res.json({ success: true, config: configObj });
    } catch (error) {
        console.error('获取配置失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/config', (req, res) => {
    try {
        const { config } = req.body;
        
        Object.entries(config).forEach(([key, value]) => {
            const type = typeof value;
            const strValue = String(value);
            
            const stmt = db.prepare(`
                INSERT INTO config (key, value, type) VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value = ?, type = ?, updated_at = CURRENT_TIMESTAMP
            `);
            stmt.run(key, strValue, type, strValue, type);
        });
        
        if (config.screenshot_base_interval !== undefined) {
            screenshotSampler.baseInterval = parseInt(config.screenshot_base_interval);
        }
        if (config.screenshot_min_interval !== undefined) {
            screenshotSampler.minInterval = parseInt(config.screenshot_min_interval);
        }
        if (config.screenshot_sensitivity !== undefined) {
            screenshotSampler.setSensitivity(parseFloat(config.screenshot_sensitivity));
        }
        
        res.json({ success: true, message: '配置保存成功' });
    } catch (error) {
        console.error('保存配置失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/screenshot/:id', (req, res) => {
    try {
        const { id } = req.params;
        const screenshot = db.prepare('SELECT image_data FROM screenshots WHERE id = ?').get(id);
        
        if (!screenshot) {
            return res.status(404).json({ success: false, error: '截图不存在' });
        }
        
        const base64Data = screenshot.image_data.replace(/^data:image\/png;base64,/, '');
        const img = Buffer.from(base64Data, 'base64');
        
        res.writeHead(200, {
            'Content-Type': 'image/png',
            'Content-Length': img.length
        });
        res.end(img);
    } catch (error) {
        console.error('获取截图失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🌿 露水凝结与蒸发模拟系统已启动                         ║
║                                                           ║
║   🚀 服务器地址: http://localhost:${PORT}                   ║
║                                                           ║
║   📊 功能列表:                                             ║
║      - 实时热力学计算 (露点、蒸气压、表面张力)           ║
║      - 水滴成核、生长、蒸发动画模拟                         ║
║      - 参数保存与历史记录查询                                 ║
║      - 截图保存功能                                         ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
});