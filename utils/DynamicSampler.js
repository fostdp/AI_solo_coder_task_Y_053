class DynamicSampler {
    constructor(options = {}) {
        this.baseInterval = options.baseInterval || 10000;
        this.minInterval = options.minInterval || 1000;
        this.maxInterval = options.maxInterval || 30000;
        
        this.currentInterval = this.baseInterval;
        this.lastSampleTime = 0;
        this.sampleCount = 0;
        
        this.changeRateHistory = [];
        this.maxHistorySize = options.maxHistorySize || 50;
        
        this.sensitivity = options.sensitivity || 1.0;
        this.adaptationSpeed = options.adaptationSpeed || 0.5;
        
        this.stats = {
            totalSamples: 0,
            intervalChanges: 0,
            minIntervalUsed: this.maxInterval,
            maxIntervalUsed: this.minInterval,
            avgInterval: 0
        };
        
        this.config = {
            highThreshold: options.highThreshold || 0.5,
            mediumThreshold: options.mediumThreshold || 0.2,
            lowThreshold: options.lowThreshold || 0.05
        };
    }

    calculateInterval(changeRate) {
        this.changeRateHistory.push({
            time: Date.now(),
            changeRate: changeRate
        });
        
        if (this.changeRateHistory.length > this.maxHistorySize) {
            this.changeRateHistory.shift();
        }

        const avgChangeRate = this.getAverageChangeRate(5);
        const targetInterval = this.calculateTargetInterval(avgChangeRate);
        
        const smoothedInterval = this.smoothInterval(targetInterval);
        const clampedInterval = Math.max(this.minInterval, Math.min(this.maxInterval, smoothedInterval));
        
        this.updateStats(clampedInterval);
        
        return clampedInterval;
    }

    calculateTargetInterval(changeRate) {
        const normalizedRate = Math.min(changeRate * this.sensitivity, 1);
        
        if (normalizedRate >= this.config.highThreshold) {
            return this.minInterval;
        } else if (normalizedRate >= this.config.mediumThreshold) {
            return this.baseInterval * 0.3;
        } else if (normalizedRate >= this.config.lowThreshold) {
            return this.baseInterval * 0.6;
        } else {
            return this.maxInterval;
        }
    }

    smoothInterval(targetInterval) {
        const oldWeight = 1 - this.adaptationSpeed;
        const newWeight = this.adaptationSpeed;
        
        const smoothed = this.currentInterval * oldWeight + targetInterval * newWeight;
        
        this.currentInterval = smoothed;
        
        return smoothed;
    }

    getAverageChangeRate(windowSize = 5) {
        if (this.changeRateHistory.length === 0) return 0;
        
        const recent = this.changeRateHistory.slice(-windowSize);
        const sum = recent.reduce((acc, item) => acc + item.changeRate, 0);
        return sum / recent.length;
    }

    shouldSample(changeRate) {
        const now = Date.now();
        const interval = this.calculateInterval(changeRate);
        
        if (now - this.lastSampleTime >= interval) {
            this.lastSampleTime = now;
            this.sampleCount++;
            return true;
        }
        
        return false;
    }

    forceSample() {
        this.lastSampleTime = Date.now();
        this.sampleCount++;
    }

    updateStats(interval) {
        this.stats.totalSamples++;
        this.stats.minIntervalUsed = Math.min(this.stats.minIntervalUsed, interval);
        this.stats.maxIntervalUsed = Math.max(this.stats.maxIntervalUsed, interval);
        this.stats.avgInterval = (
            this.stats.avgInterval * (this.stats.totalSamples - 1) + interval
        ) / this.stats.totalSamples;
    }

    setSensitivity(sensitivity) {
        this.sensitivity = Math.max(0.1, Math.min(5.0, sensitivity));
    }

    setAdaptationSpeed(speed) {
        this.adaptationSpeed = Math.max(0.1, Math.min(1.0, speed));
    }

    setIntervalRange(min, max) {
        this.minInterval = min;
        this.maxInterval = max;
        this.currentInterval = (min + max) / 2;
    }

    getIntervalLevel() {
        const ratio = this.currentInterval / this.baseInterval;
        if (ratio <= 0.15) return 'very_high';
        if (ratio <= 0.35) return 'high';
        if (ratio <= 0.7) return 'medium';
        return 'low';
    }

    getStats() {
        return {
            ...this.stats,
            currentInterval: Math.round(this.currentInterval),
            baseInterval: this.baseInterval,
            minInterval: this.minInterval,
            maxInterval: this.maxInterval,
            intervalLevel: this.getIntervalLevel(),
            sensitivity: this.sensitivity,
            recentChangeRate: this.getAverageChangeRate(5),
            historySize: this.changeRateHistory.length
        };
    }

    reset() {
        this.currentInterval = this.baseInterval;
        this.lastSampleTime = 0;
        this.sampleCount = 0;
        this.changeRateHistory = [];
        this.stats = {
            totalSamples: 0,
            intervalChanges: 0,
            minIntervalUsed: this.maxInterval,
            maxIntervalUsed: this.minInterval,
            avgInterval: 0
        };
    }

    exportConfig() {
        return {
            baseInterval: this.baseInterval,
            minInterval: this.minInterval,
            maxInterval: this.maxInterval,
            sensitivity: this.sensitivity,
            adaptationSpeed: this.adaptationSpeed,
            highThreshold: this.config.highThreshold,
            mediumThreshold: this.config.mediumThreshold,
            lowThreshold: this.config.lowThreshold,
            maxHistorySize: this.maxHistorySize
        };
    }

    importConfig(config) {
        if (config.baseInterval !== undefined) this.baseInterval = config.baseInterval;
        if (config.minInterval !== undefined) this.minInterval = config.minInterval;
        if (config.maxInterval !== undefined) this.maxInterval = config.maxInterval;
        if (config.sensitivity !== undefined) this.sensitivity = config.sensitivity;
        if (config.adaptationSpeed !== undefined) this.adaptationSpeed = config.adaptationSpeed;
        if (config.highThreshold !== undefined) this.config.highThreshold = config.highThreshold;
        if (config.mediumThreshold !== undefined) this.config.mediumThreshold = config.mediumThreshold;
        if (config.lowThreshold !== undefined) this.config.lowThreshold = config.lowThreshold;
        if (config.maxHistorySize !== undefined) this.maxHistorySize = config.maxHistorySize;
    }

    static createForScreenshot() {
        return new DynamicSampler({
            baseInterval: 10000,
            minInterval: 1000,
            maxInterval: 30000,
            sensitivity: 1.2,
            adaptationSpeed: 0.4,
            highThreshold: 0.6,
            mediumThreshold: 0.25,
            lowThreshold: 0.05
        });
    }

    static createForLogging() {
        return new DynamicSampler({
            baseInterval: 5000,
            minInterval: 500,
            maxInterval: 20000,
            sensitivity: 0.8,
            adaptationSpeed: 0.3,
            highThreshold: 0.4,
            mediumThreshold: 0.15,
            lowThreshold: 0.03
        });
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = DynamicSampler;
}
